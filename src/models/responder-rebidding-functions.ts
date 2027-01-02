/// Natural responder-rebid refinements and selected suit-quality checks.
import type { AppliesWhenResult, Call, CallEvidence, CallRefinementResult, AuctionEvalContext, RuleEvalContext, BiddingSystem, SuitBid } from './bidding-types';
import { oneNtResponseHcpShift } from './bidding-types';
import { hasPreemptSuitQuality } from './cards';
import { cheapestBidInStrainAfter, compareSuitBids, getOpeningCallInfo, getOpeningPartnershipCalls,
         getResponderCall, isLegalCall, isContractBid, getStrainFromSuitBid, openerRebidIsReverse, parseSuitBid, responseJump,
         responderPreviouslyPassed, getNegativeDoubleResponderRebidInfo } from './auction';
import { hasBasicSuitStopper, guaranteedFitRequirement, standardTwoLevelMinimumNtRange } from './common-rule-helpers';
import type { Seat, Suit } from './cards';

//// Responder's selected natural decisions after sandwich interference

type SandwichResponderDecision = 'competitiveMajor' | 'diamondPass' | 'diamondInvite' |
  'diamondInviteNt' | 'diamondGameNt' | 'repeatMinorPass' | 'repeatMajorPass' | 'repeatAfterPass' |
  'passAfterPass' | 'delayedMajor' | 'simpleRaisePass' | 'simpleRaiseCompete' |
  'acceptInvitationGame';

/// Only the explicitly reviewed natural levels and strains qualify publicly. The same
/// calculation is used for candidate selection and historical interpretation.
export function refineSandwichResponderRebid (calls: Call[], context: AuctionEvalContext,
    decision: SandwichResponderDecision): CallRefinementResult {
  const info = getSandwichResponderRebidInfo(context);
  if (info === null) return { calls: [], telemetryLines: ['Not a physical sandwich responder rebid.'] };
  const { openingSuit, response, responseBid, rebid, rebidBid, advance, latest } = info;
  const major = responseBid.strain === 'H' || responseBid.strain === 'S';
  const openingMajor = openingSuit === 'H' || openingSuit === 'S';
  const cheapestOpening = cheapestBidInStrainAfter(latest, openingSuit);
  const cheapestResponse = cheapestBidInStrainAfter(latest, responseBid.strain);
  const economicalSecond = rebidBid !== null && rebidBid.strain !== 'NT' &&
    rebidBid.strain !== openingSuit && rebidBid.level === 2 &&
    !(openingSuit === 'H' && rebidBid.strain === 'S');
  let wanted: Call[] = [];
  switch (decision) {
    case 'competitiveMajor':
      if (major && rebid === `2${responseBid.strain}` && advance !== 'Pass' &&
          cheapestResponse === `3${responseBid.strain}`) wanted = [cheapestResponse];
      break;
    case 'diamondPass': case 'diamondInvite': case 'diamondInviteNt': case 'diamondGameNt':
      if (info.opening === '1C' && response === '1D' && rebid === '2D' && advance === 'Pass') {
        wanted = [decision === 'diamondPass' ? 'Pass' : decision === 'diamondInvite' ? '3D' :
          decision === 'diamondInviteNt' ? '2NT' : '3NT'];
      }
      break;
    case 'repeatMinorPass':
      // A competitive repeat at three is not the voluntary 17–18-point jump repeat.
      if (!openingMajor && advance === 'Pass' && rebidBid?.strain === openingSuit &&
          (rebidBid.level === 2 || (rebidBid.level === 3 &&
            parseSuitBid(info.overcall)?.level === 2 &&
            cheapestBidInStrainAfter(parseSuitBid(info.overcall)!, openingSuit) === rebid))) wanted = ['Pass'];
      break;
    case 'repeatAfterPass':
      if (rebid === 'Pass' && responseBid.strain !== 'NT' && cheapestResponse === `2${responseBid.strain}` &&
          cheapestResponse !== null && !(info.overcall === 'Double' && advance === 'Pass')) wanted = [cheapestResponse];
      break;
    case 'passAfterPass':
      if (rebid === 'Pass' && !(info.overcall === 'Double' && advance === 'Pass')) wanted = ['Pass'];
      break;
    case 'delayedMajor':
      // Do not reinterpret an undisplaced voluntary raise of a repeated major as competitive.
      // A reverse or a strong NT invitation has its own strength/force meaning.
      if (openingMajor && response === '1NT' && cheapestOpening !== null &&
          !(info.overcall === 'Double' && rebid === 'Pass' && advance === 'Pass') &&
          (cheapestOpening === `2${openingSuit}` || cheapestOpening === `3${openingSuit}`) &&
          (rebid === 'Pass' || economicalSecond ||
            (rebid === `2${openingSuit}` && advance !== 'Pass'))) wanted = [cheapestOpening];
      break;
    case 'simpleRaisePass':
      if (openingMajor && rebid === `3${openingSuit}` && advance === 'Pass') wanted = ['Pass'];
      break;
    case 'simpleRaiseCompete':
      if (openingMajor && rebid === 'Pass' && advance === 'Pass' &&
          cheapestOpening === `3${openingSuit}`) wanted = [cheapestOpening];
      break;
    case 'repeatMajorPass':
      if (openingMajor && advance === 'Pass' && rebid === `2${openingSuit}`) wanted = ['Pass'];
      break;
    case 'acceptInvitationGame':
      if (advance === 'Pass' && (rebid === '3NT' || rebid === `4${openingSuit}` && openingMajor ||
          rebid === `5${openingSuit}` && !openingMajor)) wanted = ['Pass'];
      break;
  }
  return { calls: calls.filter((call) => wanted.includes(call)),
    telemetryLines: [`Reviewed natural sandwich responder ${decision}: ${wanted.join(', ') || 'none'}.`] };
}

/// Evaluate the actual responder's hand. Fit checks use the public minimum promised by
/// the specific preceding treatment, not the earlier bidder's actual cards.
export function sandwichResponderRebidApplies (call: Call, context: RuleEvalContext,
    decision: SandwichResponderDecision): AppliesWhenResult {
  const info = getSandwichResponderRebidInfo(context);
  if (info === null) return { success: false, telemetryLines: ['Not a physical sandwich responder rebid.'] };
  const f = context.handFacts;
  const opening = info.openingSuit;
  const response = info.responseBid.strain === 'NT' ? null : info.responseBid.strain;
  const rebid = info.rebidBid?.strain === 'NT' ? null : info.rebidBid?.strain ?? null;
  const requirements: NonNullable<CallEvidence['requirements']> = [];
  const points = (min: number, max: number, valuation: 'length' | 'shortage') => {
    const actual = valuation === 'length' ? f.totalPointsWLength : f.totalPointsWShortage;
    requirements.push({ kind: 'totalPoints', actual, min, max, valuation, passed: actual >= min && actual <= max });
  };
  const hcp = (min: number, max: number) => requirements.push({ kind: 'hcp', actual: f.hcp,
    min, max, passed: f.hcp >= min && f.hcp <= max });
  const length = (suit: Suit, min: number, max?: number) => requirements.push({ kind: 'suitLength', suit,
    actual: f.lengths[suit], min, max, passed: f.lengths[suit] >= min &&
      (max === undefined || f.lengths[suit] <= max) });
  const fit = (suit: Suit, partnerMinimum: number, required: number) =>
    requirements.push(guaranteedFitRequirement(context, suit, partnerMinimum, required));
  const balanced = () => requirements.push({ kind: 'balanced', actual: f.balanced, passed: f.balanced });
  let displacedAction = false;
  switch (decision) {
    case 'competitiveMajor':
      if (response === null) break;
      fit(response, 4, 9); points(8, 12, 'shortage'); break;
    case 'diamondPass': case 'diamondInvite':
      fit('D', 4, 8); points(decision === 'diamondPass' ? 6 : 11, decision === 'diamondPass' ? 10 : 12, 'shortage'); break;
    case 'diamondInviteNt': case 'diamondGameNt':
      balanced(); hcp(decision === 'diamondInviteNt' ? 11 : 13, decision === 'diamondInviteNt' ? 12 : 16); break;
    case 'repeatMinorPass': case 'repeatMajorPass': {
      const repeat = responderMinimumRepeatedSuitPassApplies(call, context, true);
      requirements.push(...(repeat.callEvidence?.requirements ?? []));
      break;
    }
    case 'repeatAfterPass':
      if (response !== null) requirements.push(...sandwichResponderRepeatRequirements(context, response));
      break;
    case 'passAfterPass':
      // A minimum responder has already described the hand. Further action is optional;
      // no partner support or advancer strength is assumed.
      if (info.response === `2${opening}`) {
        if (opening === 'H' || opening === 'S') {
          length(opening, 3); points(6, 10, 'shortage');
          const cheapest = cheapestBidInStrainAfter(info.latest, opening);
          displacedAction = (cheapest === null || parseSuitBid(cheapest)!.level > 3) &&
            guaranteedFitRequirement(context, opening, 5, 9).passed && f.totalPointsWShortage >= 8;
        }
        else { length(opening, opening === 'C' ? 5 : 4); hcp(6, 10); }
      } else if (info.response === '1NT' && (opening === 'H' || opening === 'S') &&
          f.lengths[opening] === 3 && f.totalPointsWShortage >= 11) {
        // Do not let the ordinary minimum Pass conceal a delayed limit raise.
        points(6, 10, 'shortage');
      } else if (info.response === '1NT') hcp(6, 10);
      else if (info.responseBid.level === 1) {
        points(6, 10, 'length');
        if (response !== null) {
          const cheapest = cheapestBidInStrainAfter(info.latest, response);
          displacedAction = (cheapest === null || parseSuitBid(cheapest)!.level > 2) &&
            sandwichResponderRepeatRequirements(context, response).every((check) => check.passed);
        }
      }
      else if (info.responseBid.strain === 'NT') { hcp(11, 12); balanced(); }
      else if (info.responseBid.strain === opening) {
        if (opening === 'H' || opening === 'S') points(11, 12, 'shortage'); else hcp(11, 12);
      } else if (responseJump(info.opening as SuitBid, info.response) === 1) hcp(4, 7);
      else hcp(11, 12);
      break;
    case 'delayedMajor':
      length(opening, 3, 3); fit(opening, 5, 8); points(11, 12, 'shortage');
      if (opening === 'H') length('S', 0, 3);
      break;
    case 'simpleRaisePass':
      length(opening, 3); points(6, 10, 'shortage'); break;
    case 'simpleRaiseCompete':
      fit(opening, 5, 9); points(8, 10, 'shortage'); break;
    case 'acceptInvitationGame':
      if (info.response === '2NT') { hcp(11, 12); balanced(); }
      else if (opening === 'H' || opening === 'S') { points(11, 12, 'shortage'); length(opening, 4); }
      else { hcp(11, 12); length(opening, opening === 'C' ? 5 : 4); }
      break;
  }
  const success = !displacedAction && requirements.length > 0 && requirements.every((check) => check.passed);
  return { success, telemetryLines: [`${success ? 'PASS' : 'FAIL'}: ${decision}; ${f.hcp} HCP, ` +
    `${f.totalPointsWLength} length points, ${f.totalPointsWShortage} shortage points.` +
    (displacedAction ? ' An otherwise qualifying action is displaced beyond the reviewed level.' : '')],
    callEvidence: { requirements, naturalResponderRebid: {
      kind: 'sandwich', decision, hcp: f.hcp, lengthPoints: f.totalPointsWLength,
      supportPoints: f.totalPointsWShortage, balanced: f.balanced, openingSuit: opening,
      responseSuit: response, rebidSuit: rebid, openingLength: f.lengths[opening],
      responseLength: response === null ? 0 : f.lengths[response], rebidLength: rebid === null ? 0 : f.lengths[rebid],
      openerRebid: info.rebid, sandwichCall: info.overcall, sandwichAdvance: info.advance, displacedAction, success,
    } } };
}

/// The same independent long-suit check identifies a qualifying economical repeat
/// and the judgment boundary when that repeat has been displaced beyond two.
function sandwichResponderRepeatRequirements (context: RuleEvalContext, suit: Suit):
    NonNullable<CallEvidence['requirements']> {
  const length = context.handFacts.lengths[suit];
  const points = context.handFacts.totalPointsWLength;
  return [
    { kind: 'suitLength', suit, actual: length, min: 6, passed: length >= 6 },
    { kind: 'totalPoints', actual: points, min: 8, max: 12, valuation: 'length', passed: points >= 8 && points <= 12 },
    { kind: 'goodSuitQuality', suit, passed: hasPreemptSuitQuality(context.hand, suit) },
  ];
}

/// An actual reverse remains at its original descriptive level. This helper is used
/// only after the public matcher has established a natural opener rebid.
export function sandwichResponderReverse (context: AuctionEvalContext): boolean {
  const info = getSandwichResponderRebidInfo(context);
  return info !== null && info.rebidBid !== null && info.rebidBid.strain !== 'NT' &&
    info.rebidBid.strain !== info.openingSuit && info.rebidBid.strain !== info.responseBid.strain &&
    cheapestBidInStrainAfter(info.responseBid, info.rebidBid.strain) === info.rebid &&
    openerRebidIsReverse(parseSuitBid(info.opening)!, info.responseBid, info.rebidBid);
}

/// Actual physical calls, including Passes. The matching declarations establish the
/// public meanings before these calculations run; no prior bidder's hand is consulted.
export function getSandwichResponderRebidInfo (context: AuctionEvalContext) {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (context.stage !== 'responderRebid' || opening === null ||
      !/^1[CDHS]$/.test(opening.call) || context.auction.length !== opening.index + 6 ||
      context.auction[opening.index + 1] !== 'Pass') return null;
  const i = opening.index;
  const response = context.auction[i + 2];
  const overcall = context.auction[i + 3];
  const rebid = context.auction[i + 4];
  const advance = context.auction[i + 5];
  const latest = [...context.auction].reverse().find(isContractBid);
  if (response === undefined || !isContractBid(response) || overcall === undefined ||
      overcall === 'Pass' || rebid === undefined || advance === undefined || latest === undefined) return null;
  return { opening: opening.call, openingSuit: opening.call[1] as Suit, response,
    responseBid: parseSuitBid(response)!, overcall, rebid, rebidBid: parseSuitBid(rebid),
    advance, latest: parseSuitBid(latest)! };
}

//// Other natural responder rebids after one-level suit responses

/// Repeat only the natural suit responder actually showed at the one level.
export function refineResponderOriginalOneLevelSuit (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const response = getResponderCall(context.dealer, context.auction);
  const suit = response !== null && /^1[CDHS]$/.test(response) ? response[1] : null;
  return {
    calls: suit === null ? [] : calls.filter((call) => call.endsWith(suit)),
    telemetryLines: [suit === null ? 'No original one-level suit response.' :
      `Only the original ${suit} suit may be repeated naturally.`],
  };
}

/// Seven spades require an independently playable suit for game without promised support.
export function responderSevenSpadeGameApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const length = context.handFacts.lengths.S;
  const points = context.handFacts.totalPointsWLength;
  const quality = hasPreemptSuitQuality(context.hand, 'S');
  const success = length >= 7 && points >= 13 && points <= 16 && quality;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: 4S requires 7+ spades, 13-16 length-adjusted points, ` +
    `and concentrated spade honors; length ${length}, points ${points}, quality ${quality}.`,
  ] };
}

/// Minimum responder prefers opener's repeated suit when their own suit is not long enough
/// to rebid. A minor repeat can now be five cards in a forced awkward rebid, so require
/// three-card minor support for a guaranteed eight-card fit. A single card can still be
/// acceptable opposite a known six-card major in this selected natural treatment.
export function responderMinimumRepeatedSuitPassApplies (_call: Call, context: RuleEvalContext,
    sandwich = false):
    AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction)?.call;
  const response = getResponderCall(context.dealer, context.auction);
  const openerSuit = opening !== undefined && isContractBid(opening)
    ? getStrainFromSuitBid(opening) : 'NT';
  const responseSuit = response !== null && isContractBid(response)
    ? getStrainFromSuitBid(response) : 'NT';
  const lengths = context.handFacts.lengths;
  const major = openerSuit === 'H' || openerSuit === 'S';
  const fitMinimum = major ? 1 : sandwich ? 2 : 3;
  const success = openerSuit !== 'NT' && responseSuit !== 'NT' &&
    lengths[openerSuit] >= fitMinimum && lengths[responseSuit] >= 4 &&
    lengths[responseSuit] <= 5 && context.handFacts.totalPointsWLength >= 6 &&
    context.handFacts.totalPointsWLength <= 10;
  // A reviewed competitive minor repeat promises six, unlike the quiet fallback.
  const requirements: NonNullable<CallEvidence['requirements']> | undefined =
    sandwich && openerSuit !== 'NT' && responseSuit !== 'NT' ? [
      major ? { kind: 'suitLength', suit: openerSuit, actual: lengths[openerSuit], min: fitMinimum,
        passed: lengths[openerSuit] >= fitMinimum } : guaranteedFitRequirement(context, openerSuit, 6, 8),
      { kind: 'suitLength', suit: responseSuit, actual: lengths[responseSuit], min: 4, max: 5,
        passed: lengths[responseSuit] >= 4 && lengths[responseSuit] <= 5 },
      { kind: 'totalPoints', actual: context.handFacts.totalPointsWLength, min: 6, max: 10, valuation: 'length',
        passed: context.handFacts.totalPointsWLength >= 6 && context.handFacts.totalPointsWLength <= 10 },
    ] : undefined;
  return { success, ...(requirements === undefined ? {} : { callEvidence: { requirements } }), telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: minimum preference for opener's repeated suit; ` +
    `opener suit ${openerSuit}, response suit ${responseSuit}, ` +
    `length points ${context.handFacts.totalPointsWLength}.`,
  ] };
}

/// Notrump game after a minimum repeat is most reliable with balanced values and without
/// an established eight-card major fit.  A long minor remains compatible with 3NT.
export function responderRepeatedSuitThreeNtApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction)?.call;
  const response = getResponderCall(context.dealer, context.auction);
  const openerSuit = opening !== undefined && isContractBid(opening)
    ? getStrainFromSuitBid(opening) : 'NT';
  const responseSuit = response !== null && isContractBid(response)
    ? getStrainFromSuitBid(response) : 'NT';
  const facts = context.handFacts;
  const success = openerSuit !== 'NT' && responseSuit !== 'NT' && facts.balanced &&
    facts.hcp >= 13 && facts.hcp <= 16 && facts.lengths[responseSuit] >= 4 &&
    facts.lengths[responseSuit] <= 5 &&
    (openerSuit === 'C' || openerSuit === 'D' || facts.lengths[openerSuit] <= 2);
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: balanced 13-16 HCP notrump game after a ` +
    `minimum repeat; opening ${openerSuit}, response ${responseSuit}.`,
  ] };
}

//// Responder after opener's strong balanced 2NT rebid

/// After a natural one-level major response, a five-card suit should be described to let
/// opener choose between three notrump and major game. Without that question, a balanced
/// responder can place the game directly in notrump.
export function responderStrongTwoNtThreeNtApplies (_call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const response = getResponderCall(context.dealer, context.auction);
  const suit = response !== null && /^1[HS]$/.test(response) ? response[1] as Suit : null;
  const facts = context.handFacts;
  const success = facts.balanced && facts.hcp >= 7 && facts.hcp <= 12 &&
    (suit === null || facts.lengths[suit] <= 4);
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: 3NT opposite 18-19 balanced HCP requires 7-12 HCP ` +
    `and suitable balance without an unresolved five-card responder major; ` +
    `response ${response}, HCP ${facts.hcp}.`,
  ] };
}

//// Natural responder decisions after opener shows an economical second suit

/// Keep the natural suit and level implied by the preceding auction. In particular, prefer
/// opener's *first* suit only with a credible fit; a convenient club opening may be three cards.
export function refineResponderEconomicalSuit (calls: Call[], context: AuctionEvalContext,
    role: 'opening' | 'response' | 'second', level: 2 | 3 | 4): CallRefinementResult {
  const info = getResponderEconomicalSecondSuit(context);
  if (info === null) return { calls: [], telemetryLines: ['Not an economical second-suit auction.'] };
  const wanted = `${level}${info[role]}`;
  return { calls: calls.filter((call) => call === wanted),
           telemetryLines: [`Keep ${wanted}, the natural ${role}-suit continuation.`] };
}

/// Fit, hand range and strain choices use information opener has actually promised. An
/// opening major shows five cards, but a minor may be only three after a one-level second suit.
export function responderEconomicalDecisionApplies (_call: Call, context: RuleEvalContext,
    decision: 'passSecond' | 'preferOpening' | 'repeatResponse' | 'inviteNt' | 'gameNt' |
              'inviteOpening' | 'inviteSecond' | 'majorSecondGame' | 'majorSecondPartscore' | 'majorSecondInvite'): AppliesWhenResult {
  const info = getResponderEconomicalSecondSuit(context);
  if (info === null) return { success: false, telemetryLines: ['Not an economical second-suit rebid.'] };
  const f = context.handFacts;
  const openingLength = f.lengths[info.opening];
  const responseLength = f.lengths[info.response];
  const secondLength = f.lengths[info.second];
  const lengthPoints = f.totalPointsWLength;
  const fitPoints = f.totalPointsWShortage;
  const low = lengthPoints >= 6 && lengthPoints <= 10;
  const invite = fitPoints >= 10 && fitPoints <= 12;
  const game = fitPoints >= 13 && fitPoints <= 16;
  const minorSecond = info.second === 'C' || info.second === 'D';
  const isDiscoveredMajor = info.second === 'S' && info.response === 'H' &&
    (info.opening === 'C' || info.opening === 'D') && info.secondLevel === 1;
  let success = false;
  switch (decision) {
    case 'passSecond': success = low && secondLength >= 4; break;
    case 'preferOpening': success = low &&
      openingLength >= (info.opening === 'H' || info.opening === 'S' ? 2 :
                       info.secondLevel === 1 ? 5 : 4); break;
    case 'repeatResponse': success = low && responseLength >= 6; break;
    case 'inviteNt': success = f.balanced && f.hcp >= 10 && f.hcp <= 12; break;
    case 'gameNt': {
      const unbid = (['C', 'D', 'H', 'S'] as Suit[]).find((suit) =>
        suit !== info.opening && suit !== info.response && suit !== info.second);
      success = f.balanced && f.hcp >= 13 && f.hcp <= 16 && unbid !== undefined &&
        hasBasicSuitStopper(context, unbid);
      break;
    }
    case 'inviteOpening': success = invite && info.secondLevel === 2 &&
      openingLength >= (info.opening === 'H' || info.opening === 'S' ? 3 : 4); break;
    case 'inviteSecond': success = invite && minorSecond && secondLength >= 4; break;
    case 'majorSecondPartscore': success = low && isDiscoveredMajor && secondLength >= 4; break;
    case 'majorSecondInvite': success = invite && isDiscoveredMajor && secondLength >= 4; break;
    case 'majorSecondGame': success = game && isDiscoveredMajor && secondLength >= 4; break;
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: economical second suit ${info.second}, ${decision}; ` +
    `opening ${info.opening}, response ${info.response}, lengths ${openingLength}/${responseLength}/${secondLength}, ` +
    `length points ${lengthPoints}, support points ${fitPoints}, HCP ${f.hcp}.`,
  ], callEvidence: { naturalResponderRebid: {
      kind: 'economical', decision: decision, hcp: f.hcp,
      lengthPoints: f.totalPointsWLength,
      supportPoints: f.totalPointsWShortage,
      balanced: f.balanced,
      openingSuit: info.opening, responseSuit: info.response, rebidSuit: info.second,
      openingLength, responseLength, rebidLength: secondLength,
      success,
    } } };
}


/// This identifies the *meaning* of the first three partnership bids, not a printed example
/// auction. Reverses, jumps, one-notrump responses and two-level forcing responses need their
/// own treatments; an economical second suit can show 12-18 points and only four cards in it.
export function getResponderEconomicalSecondSuit (context: AuctionEvalContext):
    { opening: Suit; response: Suit; second: Suit; secondLevel: number } | null {
  if (context.stage !== 'responderRebid') return null;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null) return null;
  const partnership = getOpeningPartnershipCalls(context.dealer, context.auction, openingInfo.seat);
  if (partnership.length !== 3 || !/^1[CDHS]$/.test(partnership[0] ?? '') ||
      !/^1[CDHS]$/.test(partnership[1] ?? '')) return null;
  const opening = parseSuitBid(partnership[0]);
  const response = parseSuitBid(partnership[1]);
  const rebid = parseSuitBid(partnership[2]);
  if (opening === null || response === null || rebid === null || rebid.strain === 'NT' ||
      response.strain === opening.strain || rebid.strain === opening.strain ||
      rebid.strain === response.strain ||
      cheapestBidInStrainAfter(response, rebid.strain) !== partnership[2] ||
      openerRebidIsReverse(opening, response, rebid)) return null;
  return { opening: opening.strain as Suit, response: response.strain as Suit,
           second: rebid.strain as Suit, secondLevel: rebid.level };
}

//// Responder after opener's strong natural second suit

/// Natural games can be chosen when their strain and existing force are both sufficiently clear.
/// A game-force does not automatically license 3NT without a stopper or major game without
/// a fit. Exceptional combined strength is left to slam-oriented judgment.
export function responderStrongSecondSuitGameApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getResponderStrongSecondSuit(context);
  if (info === null) return { success: false, telemetryLines: ['Not a selected strong second-suit auction.'] };
  const f = context.handFacts;
  const lower = info.kind === 'reverse' ? 9 : 6;
  const upper = info.kind === 'reverse' ? 11 : 10;
  const points = f.totalPointsWShortage;
  let success = false;
  if (call === '3NT') {
    const unbid = (['C', 'D', 'H', 'S'] as Suit[]).find((suit) =>
      suit !== info.opening && suit !== info.response && suit !== info.second);
    success = f.balanced && f.hcp >= lower && f.hcp <= upper &&
      unbid !== undefined && hasBasicSuitStopper(context, unbid);
  } else {
    const major = call === '4H' ? 'H' : call === '4S' ? 'S' : null;
    const secondFit = major !== null && major === info.second && f.lengths[major] >= 4;
    const originalFit = info.kind === 'jumpShift' && major !== null &&
      major === info.opening && f.lengths[major] >= 3;
    success = points >= lower && points <= upper && (secondFit || originalFit);
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${info.kind} after ${info.opening}/${info.response}/${info.second}; ` +
    `game ${call}, HCP ${f.hcp}, support points ${points}.`,
  ], callEvidence: { naturalResponderRebid: {
    kind: 'strongSecondSuit', decision: call === '3NT' ? 'gameNt' : 'majorGame',
    hcp: f.hcp, lengthPoints: f.totalPointsWLength, supportPoints: points,
    balanced: f.balanced, openingSuit: info.opening, responseSuit: info.response,
    rebidSuit: info.second, openingLength: f.lengths[info.opening],
    responseLength: f.lengths[info.response], rebidLength: f.lengths[info.second],
    forceKind: info.kind,
    missingStoppers: call === '3NT' ? (['C', 'D', 'H', 'S'] as Suit[])
      .filter((suit) => suit !== info.opening && suit !== info.response &&
        suit !== info.second && !hasBasicSuitStopper(context, suit)) : [],
    success,
  } } };
}


/// Natural major games or 3NT following opener's strong second suit.
export function responderStrongSecondSuitGamePublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  const info = getResponderStrongSecondSuit(context);
  return { calls: info === null ? [] : calls.filter((call) => call === '3NT' ||
    ((call === '4H' || call === '4S') && (call[1] === info.second ||
      (info.kind === 'jumpShift' && call[1] === info.opening)))) };
}

/// Classify the first three partnership bids by their established meanings. A reverse is a
/// cheapest forcing new suit; a strong jump shift jumps one level beyond an economical new suit.
/// Neither the printed suit combination nor the opponent's intervening Passes define the family.
export function getResponderStrongSecondSuit (context: AuctionEvalContext):
    { kind: 'reverse' | 'jumpShift'; opening: Suit; response: Suit; second: Suit } | null {
  const sandwich = getSandwichResponderRebidInfo(context);
  const continuation = getUncontestedThreeCallContinuation(context) ??
    (sandwich?.advance === 'Pass' ? sandwich : null);
  if (continuation === null || !/^1[CDHS]$/.test(continuation.opening) ||
      !/^1[CDHS]$/.test(continuation.response)) return null;
  const opening = parseSuitBid(continuation.opening);
  const response = parseSuitBid(continuation.response);
  const rebid = parseSuitBid(continuation.rebid);
  if (opening === null || response === null || rebid === null || rebid.strain === 'NT' ||
      opening.strain === response.strain || rebid.strain === opening.strain ||
      rebid.strain === response.strain) return null;
  const cheapest = cheapestBidInStrainAfter(response, rebid.strain);
  const cheapestParsed = cheapest === null ? null : parseSuitBid(cheapest);
  if (cheapestParsed === null) return null;
  const reverse = rebid.level === cheapestParsed.level &&
    openerRebidIsReverse(opening, response, rebid);
  const jumpShift = rebid.level === cheapestParsed.level + 1 &&
    ! openerRebidIsReverse(opening, response, cheapestParsed);
  if (!reverse && (!jumpShift || sandwich !== null)) return null;
  return { kind: reverse ? 'reverse' : 'jumpShift', opening: opening.strain as Suit,
           response: response.strain as Suit, second: rebid.strain as Suit };
}

//// Responder after a natural 1NT response to a major opening

/// Name opener's major, not an unbid major, when an invitation is accepted in game.
export function refineResponderAfterMajorOneNtStrongGame (calls: Call[], context: AuctionEvalContext,
    kind: 'ntInvite' | 'jumpRepeat'): CallRefinementResult {
  const info = getResponderAfterMajorOneNtStrong(context);
  const wanted = info?.kind === kind ? `4${info.opening}` : null;
  return { calls: calls.filter((call) => call === wanted),
    telemetryLines: [wanted === null ? 'Not this major-game invitation family.' :
      `Accept opener's invitation in ${wanted}.`] };
}

/// Simple choices opposite a natural 18-19 HCP 2NT invitation or a six-card
/// major jump rebid. With a known three-card major fit after 2NT, the concealed
/// 11-12-point limit raise can place 4M rather than insist on notrump.
export function responderAfterMajorOneNtStrongApplies (call: Call, context: RuleEvalContext,
    choice: 'declineNt' | 'acceptNt' | 'gameMajorAfterNt' |
            'declineJumpMajor' | 'acceptJumpMajor'): AppliesWhenResult {
  const info = getResponderAfterMajorOneNtStrong(context);
  if (info === null) return { success: false, telemetryLines: ['Not a selected strong major-1NT continuation.'] };
  const f = context.handFacts;
  const length = f.lengths[info.opening];
  const ntChoice = choice === 'declineNt' || choice === 'acceptNt' ||
    choice === 'gameMajorAfterNt';
  const hcpMinimum = choice === 'declineNt' || choice === 'declineJumpMajor' ? 6 : 8;
  const hcpMaximum = choice === 'declineNt' || choice === 'declineJumpMajor' ? 7 : 12;
  const hcpCheck = { kind: 'hcp' as const, actual: f.hcp, min: hcpMinimum,
    max: hcpMaximum, passed: f.hcp >= hcpMinimum && f.hcp <= hcpMaximum };
  const requirements: NonNullable<CallEvidence['requirements']> =
    choice === 'gameMajorAfterNt' ? [
      { kind: 'suitLength', suit: info.opening, actual: length, exact: 3,
        passed: length === 3 },
      { kind: 'totalPoints', actual: f.totalPointsWShortage, min: 11, max: 12,
        passed: f.totalPointsWShortage >= 11 && f.totalPointsWShortage <= 12 },
    ] : ntChoice ? [
      hcpCheck,
      { kind: 'balanced', actual: f.balanced, passed: f.balanced },
      { kind: 'suitLength', suit: info.opening, actual: length, max: 2,
        passed: length <= 2 },
    ] : [
      hcpCheck,
      { kind: 'suitLength', suit: info.opening, actual: length, min: 2,
        passed: length >= 2 },
    ];
  const correctContext = (ntChoice ? info.kind === 'ntInvite' : info.kind === 'jumpRepeat');
  const correctCall = choice === 'gameMajorAfterNt' || choice === 'acceptJumpMajor' ?
    call === `4${info.opening}` : true;
  const success = correctContext && correctCall && requirements.every((check) => check.passed);
  return { success, callEvidence: {
    requirements,
    naturalResponderRebid: {
      kind: 'majorOneNt', decision: choice, hcp: f.hcp,
      lengthPoints: f.totalPointsWLength, supportPoints: f.totalPointsWShortage,
      balanced: f.balanced, openingSuit: info.opening, responseSuit: null,
      rebidSuit: null, openingLength: length, responseLength: 0, rebidLength: 0,
      openerRebid: info.kind, success,
    },
  }, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${choice} after major-1NT ${info.kind}; ` +
    `responder ${f.hcp} HCP, ${length} ${info.opening} cards, ` +
    `${f.totalPointsWShortage} total points with shortage.`,
  ] };
}

/// Stronger opener rebids after a major-opening 1NT response have different meanings
/// from an economical two-level suit rebid. Keep this classification separate so
/// ordinary signoffs and limit raises cannot leak into a reverse or jump shift.
export function getResponderAfterMajorOneNtStrong (context: AuctionEvalContext):
    { opening: 'H' | 'S'; kind: 'reverse' | 'ntInvite' | 'jumpRepeat' | 'jumpShift' } | null {
  if (context.stage !== 'responderRebid') return null;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null) return null;
  const bids = getOpeningPartnershipCalls(context.dealer, context.auction, openingInfo.seat);
  if (bids.length !== 3 || (bids[0] !== '1H' && bids[0] !== '1S') ||
      bids[1] !== '1NT') return null;
  const opening = bids[0][1] as 'H' | 'S';
  const rebid = bids[2];
  const kind = opening === 'H' && rebid === '2S' ? 'reverse' :
    rebid === '2NT' ? 'ntInvite' :
    rebid === `3${opening}` ? 'jumpRepeat' :
    // Opener's maximum-strength jump shift is into a lower-ranking new suit.
    /^3[CDH]$/.test(rebid) && rebid[1] !== opening &&
      (opening === 'S' || rebid[1] === 'C' || rebid[1] === 'D') ? 'jumpShift' : null;
  return kind === null ? null : { opening, kind };
}

/// Select the suit and level from opener's real auction, not a hardcoded major.
export function refineResponderAfterMajorOneNt (calls: Call[], context: AuctionEvalContext,
    choice: 'twoMajor' | 'threeMajor' | 'ownMinor'): CallRefinementResult {
  const info = getResponderAfterMajorOneNt(context);
  if (info === null) return { calls: [], telemetryLines: ['Not a natural 1NT-major continuation.'] };
  if (choice === 'ownMinor') {
    const wanted = (['C', 'D'] as Suit[]).map((suit) =>
      cheapestBidInStrainAfter({ level: 2, strain: info.rebid }, suit));
    return { calls: calls.filter((call) => wanted.some((bid) => bid === call)),
      telemetryLines: ['Show a long unbid minor at its cheapest legal level.'] };
  }
  const wanted = `${choice === 'twoMajor' ? 2 : 3}${info.opening}`;
  return { calls: calls.filter((call) => call === wanted),
    telemetryLines: [`Show ${wanted}, referring to opener's original major.`] };
}

/// After opener has fulfilled a forcing 1NT response, these natural second calls
/// can be nonforcing. Requirements use the actual prior promises, including the
/// possibility of a two-card club or three-card diamond fallback under a forcing-1NT agreement.
export function responderAfterMajorOneNtApplies (call: Call, context: RuleEvalContext,
    system: BiddingSystem, decision: 'passMajor' | 'inviteMajor' | 'preferMajor' |
    'passSecond' | 'longMinor' | 'delayedLimitRaise' | 'inviteNt'): AppliesWhenResult {
  const info = getResponderAfterMajorOneNt(context);
  if (info === null) return { success: false, telemetryLines: ['Not a major-1NT continuation.'] };
  const facts = context.handFacts;
  const majorLength = facts.lengths[info.opening];
  const suitLength = facts.lengths[info.rebid];
  const sandwich = getSandwichResponderRebidInfo(context);
  const delayedSupport = sandwich !== null && majorLength === 3 &&
    (info.opening !== 'H' || facts.lengths.S <= 3) &&
    facts.totalPointsWShortage >= 11 && facts.totalPointsWShortage <= 12;
  const minimum = facts.hcp >= 6 && facts.hcp <= 10 && !delayedSupport;
  let success = false;
  switch (decision) {
    case 'passMajor':
      success = info.kind === 'repeat' && minimum && majorLength >= 2;
      break;
    case 'inviteMajor':
      success = info.kind === 'repeat' && majorLength >= 2 &&
        facts.totalPointsWShortage >= 11 && facts.totalPointsWShortage <= 12;
      break;
    case 'preferMajor':
      success = info.kind === 'second' && minimum && majorLength >= 2;
      break;
    case 'passSecond':
      success = info.kind === 'second' && minimum &&
        suitLength >= (sandwich !== null || info.rebid === 'H' || system.majorOneNtResponse === 'nonForcing' ||
                       responderPreviouslyPassed(context.dealer, context.auction) ? 4 :
                       info.rebid === 'C' ? 6 : 5);
      break;
    case 'longMinor': {
      const suit = call[call.length - 1] as Suit;
      success = info.kind === 'second' && minimum &&
        (suit === 'C' || suit === 'D') && suit !== info.rebid &&
        facts.lengths[suit] >= 6;
      break;
    }
    case 'delayedLimitRaise':
      success = info.kind === 'second' && majorLength === 3 &&
        (info.opening !== 'H' || facts.lengths.S <= 3) &&
        facts.totalPointsWShortage >= 11 && facts.totalPointsWShortage <= 12;
      break;
    case 'inviteNt':
      success = info.kind === 'second' && facts.balanced && facts.hcp >= 10 &&
        facts.hcp <= 12 && majorLength <= 2;
      break;
  }
  const fit = sandwich !== null && decision === 'passSecond' && info.kind === 'second'
    ? guaranteedFitRequirement(context, info.rebid, 4, 8) : undefined;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${decision} after ${info.kind} of ${info.rebid}; ` +
    `HCP ${facts.hcp}, major length ${majorLength}, second length ${suitLength}, ` +
    `forcing 1NT ${system.majorOneNtResponse === 'forcing'}.`,
  ], callEvidence: { ...(fit === undefined ? {} : { requirements: [fit] }), naturalResponderRebid: {
      kind: 'majorOneNt', decision: decision, hcp: facts.hcp,
      lengthPoints: facts.totalPointsWLength,
      supportPoints: facts.totalPointsWShortage,
      balanced: facts.balanced,
      openingSuit: info.opening, responseSuit: null, rebidSuit: info.rebid,
      openingLength: majorLength, responseLength: 0, rebidLength: suitLength,
      forcingOneNt: sandwich === null && system.majorOneNtResponse === 'forcing' &&
        !responderPreviouslyPassed(context.dealer, context.auction),
      ...(sandwich === null ? {} : { sandwichCall: sandwich.overcall, sandwichAdvance: sandwich.advance }),
      success,
    } } };
}


/// A 1NT response can be forcing, nonforcing, or a three-card limit-raise route.
/// Classify opener's ordinary two-level rebid without claiming a manufactured minor
/// necessarily contains four cards. Reverses, jump rebids, and strong 2NT are separate.
export function getResponderAfterMajorOneNt (context: AuctionEvalContext):
    { opening: Suit; rebid: Suit; kind: 'repeat' | 'second' } | null {
  if (context.stage !== 'responderRebid') return null;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null) return null;
  const partnership = getOpeningPartnershipCalls(context.dealer, context.auction, openingInfo.seat);
  if (partnership.length !== 3 || !/^1[HS]$/.test(partnership[0] ?? '') ||
      partnership[1] !== '1NT' || !/^2[CDHS]$/.test(partnership[2] ?? '')) return null;
  const opening = partnership[0][1] as Suit;
  const rebid = partnership[2][1] as Suit;
  if (rebid !== opening && cheapestBidInStrainAfter({ level: 1, strain: 'NT' }, rebid) !==
      partnership[2]) return null;
  // A 2S rebid over 1H-1NT is a strong reverse, not an economical second suit.
  if (rebid !== opening && rebid === 'S' && opening === 'H') return null;
  return { opening, rebid, kind: rebid === opening ? 'repeat' : 'second' };
}

//// Responder after a natural 1NT response to a minor opening

/// Minimum suit selections and a natural 2NT invitation answer use the actual opening
/// minor and responder's balanced 6-10 HCP promise. Strong and forcing rebids are excluded.
export function responderAfterMinorOneNtApplies (_call: Call, context: RuleEvalContext,
    choice: 'passRepeat' | 'passSecond' | 'preferOpening' | 'decline2Nt' |
            'accept2Nt' | 'declineJump' | 'passGame'): AppliesWhenResult {
  const info = getResponderAfterMinorOneNt(context);
  if (info === null) return { success: false, telemetryLines: ['Not a natural minor-1NT continuation.'] };
  const f = context.handFacts;
  let success = false;
  switch (choice) {
    case 'passRepeat': success = info.kind === 'repeat' && f.hcp >= 6 && f.hcp <= 10 &&
      f.lengths[info.opening] >= 2; break;
    case 'passSecond': success = info.kind === 'second' && f.hcp >= 6 && f.hcp <= 10 &&
      f.lengths.C >= 4; break;
    case 'preferOpening': success = info.kind === 'second' && f.hcp >= 6 && f.hcp <= 10 &&
      f.lengths.D >= 3 && f.lengths.C <= 3; break;
    case 'decline2Nt': success = info.kind === 'ntInvite' && f.balanced && f.hcp === 6; break;
    case 'accept2Nt': success = info.kind === 'ntInvite' && f.balanced && f.hcp >= 7 &&
      f.hcp <= 10; break;
    case 'declineJump': success = info.kind === 'jumpRepeat' && f.hcp >= 6 &&
      f.hcp <= 7 && f.lengths[info.opening] >= 2; break;
    case 'passGame': success = (info.kind === 'gameNt' || info.kind === 'gameMinor') &&
      f.hcp >= 6 && f.hcp <= 10; break;
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: natural minor-1NT ${choice}; opener ${info.opening}, ` +
    `rebid ${info.kind}, responder ${f.hcp} HCP.`,
  ], callEvidence: { naturalResponderRebid: {
      kind: 'minorOneNt', decision: choice, hcp: f.hcp,
      lengthPoints: f.totalPointsWLength,
      supportPoints: f.totalPointsWShortage,
      balanced: f.balanced,
      openingSuit: info.opening, responseSuit: null, rebidSuit: null,
      openingLength: f.lengths[info.opening], responseLength: 0, rebidLength: 0,
      success,
    } } };
}


/// The response denied a four-card major and was nonforcing. Distinguish the natural
/// minimum descriptions and invitations from reverse/jump-shift forcing obligations.
export function getResponderAfterMinorOneNt (context: AuctionEvalContext):
    { opening: 'C' | 'D'; kind: 'repeat' | 'second' | 'jumpRepeat' | 'ntInvite' |
                           'gameNt' | 'gameMinor' } | null {
  if (context.stage !== 'responderRebid') return null;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null) return null;
  const bids = getOpeningPartnershipCalls(context.dealer, context.auction, openingInfo.seat);
  if (bids.length !== 3 || (bids[0] !== '1C' && bids[0] !== '1D') ||
      bids[1] !== '1NT') return null;
  const opening = bids[0][1] as 'C' | 'D';
  const rebid = bids[2];
  const kind = rebid === `2${opening}` ? 'repeat' :
    opening === 'D' && rebid === '2C' ? 'second' :
    rebid === `3${opening}` ? 'jumpRepeat' :
    rebid === '2NT' ? 'ntInvite' :
    rebid === '3NT' ? 'gameNt' :
    rebid === `5${opening}` ? 'gameMinor' : null;
  return kind === null ? null : { opening, kind };
}

//// Responder after opener jump-repeats a six-card minor following a one-level major response

/// The 3m jump repeat is invitational, not forcing.  A minimum responder with an
/// eight-card minor fit may Pass; 3NT needs additional HCP, balance, and stoppers in
/// both suits neither partner bid.  Other choices need judgment and scope guidance.
export function responderAfterMinorJumpRepeatApplies (_call: Call, context: RuleEvalContext,
    choice: 'pass' | 'threeNt'): AppliesWhenResult {
  const info = getResponderAfterMinorJumpRepeat(context);
  if (info === null) return { success: false, telemetryLines: ['Not an uncontested 1m–1M–3m jump repeat.'] };
  const f = context.handFacts;
  const unbid = (['C', 'D', 'H', 'S'] as Suit[]).filter((suit) =>
    suit !== info.opening && suit !== info.response);
  const success = choice === 'pass'
    ? f.hcp >= 6 && f.hcp <= 9 && f.lengths[info.opening] >= 2 &&
      f.lengths[info.response] <= 5
    : f.hcp >= 11 && f.hcp <= 12 && f.balanced &&
      f.lengths[info.response] === 4 &&
      unbid.every((suit) => hasBasicSuitStopper(context, suit));
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${choice} after 1${info.opening}–1${info.response}–3${info.opening}; ` +
    `responder ${f.hcp} HCP, opening minor length ${f.lengths[info.opening]}, ` +
    `response major length ${f.lengths[info.response]}.`,
  ] };
}


/// Recognize exactly the uncontested 1m–1M–3m invitation.  Physical opponent Passes
/// matter: a superficially similar competitive auction has different meanings.  Passes
/// before the opening (including a non-dealer opener) are harmless.
export function getResponderAfterMinorJumpRepeat (context: AuctionEvalContext):
    { opening: 'C' | 'D'; response: 'H' | 'S' } | null {
  if (context.stage !== 'responderRebid') return null;
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null || (opening.call !== '1C' && opening.call !== '1D') ||
      context.auction.length !== opening.index + 6) return null;
  const start = opening.index;
  const response = context.auction[start + 2];
  const sandwich = getSandwichResponderRebidInfo(context);
  const prior = sandwich === null ? null : parseSuitBid(sandwich.overcall);
  const jumpStillVoluntary = sandwich === null || prior === null ||
    cheapestBidInStrainAfter(prior, opening.call[1] as Suit) === `2${opening.call[1]}`;
  if ((response !== '1H' && response !== '1S') ||
      context.auction[start + 1] !== 'Pass' ||
      !jumpStillVoluntary ||
      context.auction[start + 4] !== `3${opening.call[1]}` ||
      context.auction[start + 5] !== 'Pass') return null;
  return { opening: opening.call[1] as 'C' | 'D', response: response[1] as 'H' | 'S' };
}

//// Natural responder choices after a 2/1 game-forcing response

/// Only the suit known from the auction may be chosen. A direct 4M may use two-card
/// support when opener has repeated a six-card major; a slower 3M shows three-card
/// support and extra strength, preserving bidding space for possible slam interest.
export function refineResponderTwoOverOneSuit (calls: Call[], context: AuctionEvalContext,
    choice: 'openingGame' | 'openingSlowRaise' | 'secondMajorGame' | 'repeatResponse'):
    CallRefinementResult {
  const info = getResponderTwoOverOne(context);
  const wanted = info === null ? null : choice === 'openingGame' ? `4${info.opening}` :
    choice === 'openingSlowRaise' ? `3${info.opening}` :
    choice === 'secondMajorGame' && info.second !== null ? `4${info.second}` :
    choice === 'repeatResponse' ? `3${info.response}` : null;
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
           telemetryLines: [wanted === null ? 'No qualifying 2/1 natural suit.' :
             `Keep the ${wanted} continuation of the established 2/1 game force.`] };
}

/// Public game targets in the modeled 2/1 auction, without assuming the bidder has the fit.
export function responderTwoOverOneGamePublicMeaning (calls: Call[], context: AuctionEvalContext,
    choice: 'openingGame' | 'secondMajorGame'): { calls: Call[] } {
  const info = getResponderTwoOverOne(context);
  if (info === null || (choice === 'openingGame' && info.kind !== 'repeatOpening')) return { calls: [] };
  return refineResponderTwoOverOneSuit(calls, context, choice);
}

/// Require the game force to remain active. A direct game needs a known fit or a
/// sound notrump strain; economical descriptions are forcing, not final contracts.
export function responderTwoOverOneApplies (call: Call, context: RuleEvalContext,
    choice: 'openingGame' | 'openingSlowRaise' | 'secondMajorGame' |
            'repeatResponse' | 'gameNt' | 'forcingNt' | 'passReachedGame' | 'openingMinorRaise'): AppliesWhenResult {
  const info = getResponderTwoOverOne(context);
  if (info === null) return { success: false, telemetryLines: ['Not a natural 2/1 game-force auction.'] };
  const f = context.handFacts;
  // Only game placements and acceptance of game use the ordinary strength window.
  const ordinary = f.hcp >= 13 && f.hcp <= 16;
  const supportPoints = f.totalPointsWShortage;
  const openingMajor = info.opening === 'H' || info.opening === 'S';
  const newMajor = info.second === 'H' || info.second === 'S';
  const knownOpeningFit = openingMajor && info.kind === 'repeatOpening' &&
    f.lengths[info.opening] >= 2;
  const knownMajorFit = openingMajor && f.lengths[info.opening] >= 3;
  const diamondFit = choice === 'openingMinorRaise' ? guaranteedFitRequirement(context, 'D', 5, 8) : undefined;
  let success = false;
  switch (choice) {
    case 'passReachedGame': {
      // Responder may accept a game in notrump, or a natural suit game with some fit.
      // Stronger/slam-going hands and unsuitable game contracts retain boundary guidance.
      success = ordinary && responderTwoOverOneReachedGame(context) &&
        (info.rebid === '3NT' || f.lengths[info.rebid[1] as Suit] >= 2);
      break;
    }
    case 'openingGame':
      success = ordinary && knownOpeningFit && call === `4${info.opening}` &&
        supportPoints <= 17; break;
    case 'openingMinorRaise':
      success = info.opening === 'D' && info.response === 'C' && info.rebid === '2D' &&
        call === '3D' && f.hcp >= 13 && diamondFit?.passed === true;
      break;
    case 'openingSlowRaise':
      success = openingMajor && f.lengths[info.opening] >= 3 &&
        supportPoints >= 17 && call === `3${info.opening}` &&
        (info.kind === 'repeatOpening' || info.kind === 'secondSuit' || info.kind === 'twoNt'); break;
    case 'secondMajorGame':
      success = ordinary && newMajor && f.lengths[info.second!] >= 4 &&
        supportPoints <= 17 && call === `4${info.second}`; break;
    case 'repeatResponse':
      success = f.hcp >= 13 && f.lengths[info.response] >= 6 &&
        (info.kind === 'repeatOpening' || info.kind === 'secondSuit' || info.kind === 'twoNt') &&
        call === `3${info.response}`; break;
    case 'gameNt': {
      const unbid = (['C', 'D', 'H', 'S'] as Suit[]).filter((suit) =>
        suit !== info.opening && suit !== info.response && suit !== info.second);
      success = call === '3NT' && ordinary && f.balanced && ! knownOpeningFit &&
        !(newMajor && f.lengths[info.second!] >= 4) &&
        (info.kind === 'twoNt' || info.kind === 'repeatOpening' || info.kind === 'secondSuit' ||
          (info.kind === 'raiseResponse' && info.opening === 'D' && info.response === 'C')) &&
        unbid.every((suit) => hasBasicSuitStopper(context, suit));
      break;
    }
    case 'forcingNt': {
      success = call === '2NT' && f.hcp >= 13 && f.balanced &&
        (info.kind === 'repeatOpening' || info.kind === 'secondSuit') &&
        ! knownOpeningFit && !(newMajor && f.lengths[info.second!] >= 4);
      // Responder remains game forcing: unbid-suit stoppers are not prerequisites
      // for a descriptive 2NT. The separate 3NT rule retains its stopper tests.
      break;
    }
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: 2/1 ${choice} after ${info.opening}/${info.response}/${info.rebid}; ` +
    `HCP ${f.hcp}, support points ${supportPoints}, original/response lengths ` +
    `${f.lengths[info.opening]}/${f.lengths[info.response]}.`,
  ], callEvidence: { ...(diamondFit === undefined ? {} : { requirements: [diamondFit,
      { kind: 'hcp' as const, actual: f.hcp, min: 13, passed: f.hcp >= 13 }] }), naturalResponderRebid: {
      kind: 'twoOverOne', decision: choice, hcp: f.hcp,
      lengthPoints: f.totalPointsWLength,
      supportPoints: f.totalPointsWShortage,
      balanced: f.balanced,
      openingSuit: info.opening, responseSuit: info.response, rebidSuit: info.second,
      openingLength: f.lengths[info.opening], responseLength: f.lengths[info.response],
      rebidLength: info.second === null ? 0 : f.lengths[info.second],
      missingStoppers: choice === 'gameNt' ? (['C', 'D', 'H', 'S'] as Suit[])
        .filter((suit) => suit !== info.opening && suit !== info.response &&
          suit !== info.second && !hasBasicSuitStopper(context, suit)) : [],
      knownMajorFit,
      openerRebid: info.rebid,
      success,
    } } };
}


/// Only natural games in a previously shown partnership suit (or 3NT) qualify for the
/// selected 2/1 reached-game Pass rule.  Game-force satisfaction alone does not establish
/// bidding intent: a jump in an unbid suit or 4NT may still require a conventional reply.
/// The caller establishes the 2/1 agreement and original force.
export function responderTwoOverOneReachedGame (context: AuctionEvalContext): boolean {
  const info = getResponderTwoOverOne(context);
  if (info === null) return false;
  return info.rebid === '3NT' ||
    ((info.opening === 'H' || info.opening === 'S') && info.rebid === `4${info.opening}`) ||
    (info.response === 'H' && info.rebid === '4H') ||
    ((info.opening === 'C' || info.opening === 'D') && info.rebid === `5${info.opening}`) ||
    ((info.response === 'C' || info.response === 'D') && info.rebid === `5${info.response}`);
}

/// Describe the original 2/1 auction at responder's rebid for candidate qualification.
export function getResponderTwoOverOne (context: AuctionEvalContext):
    ReturnType<typeof getTwoOverOneOpeningResponseRebid> {
  if (context.stage !== 'responderRebid') return null;
  return getTwoOverOneOpeningResponseRebid(context.dealer, context.auction);
}

/// Identify the original 2/1 auction by its first three partnership bids, without depending
/// on whose turn follows opener's rebid. The original minor might have been a three-card
/// suit on the separate game-forcing major-support route.
function getTwoOverOneOpeningResponseRebid (dealer: Seat, auction: Call[]):
    { opening: Suit; response: Suit; rebid: Call;
      kind: 'repeatOpening' | 'raiseResponse' | 'secondSuit' | 'twoNt' | 'other';
      second: Suit | null } | null {
  const openingInfo = getOpeningCallInfo(dealer, auction);
  if (openingInfo === null) return null;
  const bids = getOpeningPartnershipCalls(dealer, auction, openingInfo.seat);
  if (bids.length !== 3 || !/^1[DHS]$/.test(bids[0] ?? '') ||
      !/^2[CDH]$/.test(bids[1] ?? '') ||
      responseJump(bids[0] as `1${Suit}`, bids[1] as `2${Suit}`) !== 0 || bids[0][1] === bids[1][1]) return null;
  const opening = bids[0][1] as Suit;
  const response = bids[1][1] as Suit;
  if (responderPreviouslyPassed(dealer, auction)) return null;
  const rebid = bids[2];
  const suit = parseSuitBid(rebid);
  const repeat = suit !== null && suit.strain === opening && suit.level === 2;
  const raise = suit !== null && suit.strain === response && suit.level === 3;
  const second = suit !== null && suit.strain !== 'NT' &&
    suit.strain !== opening && suit.strain !== response ? suit.strain as Suit : null;
  return { opening, response, rebid,
           kind: repeat ? 'repeatOpening' : raise ? 'raiseResponse' :
             second !== null ? 'secondSuit' : rebid === '2NT' ? 'twoNt' : 'other', second };
}

//// Standard two-level new-suit responder continuations

/// The bid chosen must follow from opener's actual rebid, not merely the opening suit.
export function refineResponderStandardTwoLevel (calls: Call[], context: AuctionEvalContext,
    choice: 'repeatResponse' | 'majorGame'): CallRefinementResult {
  const info = getResponderStandardTwoLevel(context);
  if (info === null) return { calls: [], telemetryLines: ['Not a Standard two-level new-suit auction.'] };
  const wanted = choice === 'repeatResponse' ? `3${info.response}` : `4${info.response}`;
  return { calls: calls.filter((call) => call === wanted),
           telemetryLines: [`Choose ${wanted} using the natural preceding suit promises.`] };
}

/// Select only straightforward nonforcing signoffs and game placements. The original
/// one-round force has been satisfied, but responder's 11+ HCP is not an upper bound.
export function responderStandardTwoLevelApplies (_call: Call, context: RuleEvalContext,
    system: BiddingSystem, choice: 'repeatResponse' | 'passRaise' | 'preferDiamonds' | 'passNt' |
            'gameNt' | 'majorGame' | 'passGame'): AppliesWhenResult {
  const info = getResponderStandardTwoLevel(context);
  if (info === null) return { success: false, telemetryLines: ['Not a Standard two-level new-suit auction.'] };
  const f = context.handFacts;
  const minimum = f.hcp >= 11 && f.hcp <= 12;
  const minimumNtStrength = info.kind === 'minimumNt' && (choice === 'passNt' || choice === 'gameNt') ?
    standardTwoLevelNtStrength(context, system) : undefined;
  let success = false;
  switch (choice) {
    case 'repeatResponse': success = (info.kind === 'repeat' || info.kind === 'minorRepeat') &&
      minimum && f.lengths[info.response] >= 6; break;
    case 'passRaise': success = info.kind === 'raise' && minimum &&
      f.totalPointsWShortage <= 12; break;
    case 'preferDiamonds': success = info.opening === 'D' && info.response === 'C' &&
      info.kind === 'minorRepeat' && minimum && f.lengths.D >= 3; break;
    case 'passNt': success = info.kind === 'minimumNt' && minimum && f.balanced; break;
    case 'gameNt': success = info.kind === 'minimumNt' && f.balanced &&
      f.hcp >= 13 && minimumNtStrength?.slamPossible === false; break;
    case 'majorGame': success = info.kind === 'raise' && info.response === 'H' &&
      f.totalPointsWShortage >= 13 && f.totalPointsWShortage <= 16; break;
    case 'passGame': success = info.kind === 'gameNt' && f.hcp >= 11 && f.hcp <= 12; break;
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: Standard two-level ${choice}; ` +
    `${info.opening}-${info.response}-${info.rebid}, ${f.hcp} HCP.`,
  ], callEvidence: { naturalResponderRebid: {
    kind: 'standardTwoLevel', decision: choice, hcp: f.hcp,
    lengthPoints: f.totalPointsWLength, supportPoints: f.totalPointsWShortage,
    balanced: f.balanced, openingSuit: info.opening, responseSuit: info.response,
    rebidSuit: null, openingLength: f.lengths[info.opening],
    responseLength: f.lengths[info.response], rebidLength: 0,
    ...(minimumNtStrength === undefined ? {} : { minimumNtStrength }),
    openerRebid: info.rebid, success,
  } } };
}


/// A balanced responder with possible slam strength needs judgment rather than a routine signoff.
export function responderStandardTwoLevelSlamInterest (context: RuleEvalContext, system: BiddingSystem): boolean {
  return getResponderStandardTwoLevel(context)?.kind === 'minimumNt' && context.handFacts.balanced &&
    context.handFacts.hcp >= 13 && standardTwoLevelNtStrength(context, system).slamPossible;
}

/// Use only responder's cards and opener's public range; 33 HCP is the selected NT slam guideline.
function standardTwoLevelNtStrength (context: RuleEvalContext, system: BiddingSystem):
    NonNullable<NonNullable<CallEvidence['naturalResponderRebid']>['minimumNtStrength']> {
  const { min, max } = standardTwoLevelMinimumNtRange(context, system);
  return minimumNtStrength(context.handFacts.hcp, min, max);
}

/// Combined HCP from responder's hand and the public range of a balanced opener.
function minimumNtStrength (hcp: number, min: number, max: number):
    NonNullable<NonNullable<CallEvidence['naturalResponderRebid']>['minimumNtStrength']> {
  return { openerMin: min, openerMax: max, combinedMin: hcp + min, combinedMax: hcp + max,
    slamPossible: hcp + max >= 33 };
}

/// The first two partnership bids establish a one-round force. Only ordinary natural
/// Standard responses qualify; the same printed auction under 2/1 is game forcing.
/// An opener repeat at the two level may be a restricted five-card major fallback.
export function getResponderStandardTwoLevel (context: AuctionEvalContext):
    { opening: Suit; response: Suit; rebid: string;
      kind: 'repeat' | 'raise' | 'minorRepeat' | 'minimumNt' | 'gameNt' | 'other' } | null {
  if (context.stage !== 'responderRebid') return null;
  const openingInfo = getOpeningCallInfo(context.dealer, context.auction);
  if (openingInfo === null) return null;
  const bids = getOpeningPartnershipCalls(context.dealer, context.auction, openingInfo.seat);
  if (bids.length !== 3 || !/^1[DHS]$/.test(bids[0] ?? '') ||
      !/^2[CDH]$/.test(bids[1] ?? '')) return null;
  const opening = bids[0] as `1${Suit}`;
  const response = bids[1] as `2${Suit}`;
  if (opening[1] === response[1] || responseJump(opening, response) !== 0) return null;
  const rebid = bids[2];
  const repeated = rebid === `2${opening[1]}`;
  const raised = rebid === `3${response[1]}`;
  const kind = repeated ? (opening === '1D' ? 'minorRepeat' : 'repeat') :
    raised ? 'raise' : rebid === '2NT' ? 'minimumNt' :
    rebid === '3NT' ? 'gameNt' : 'other';
  return { opening: opening[1] as Suit, response: response[1] as Suit, rebid, kind };
}

//// Selected natural game placement after a direct negative Double

/// Match only the reviewed physical auction.  The public interpretation must not
/// depend on the hidden strength or suit lengths of either previous bidder.
export function negativeDoubleResponderNtPublicMeaning (calls: Call[], context: AuctionEvalContext):
    { calls: Call[] } {
  return { calls: getNegativeDoubleResponderRebidInfo(context.dealer, context.auction) === null
    ? [] : calls.filter((call) => call === '3NT') };
}

/// Opener's minimum NT promises the selected 12–14 HCP and an opposing stopper.
/// A cheapest implied-minor rebid has a fit, not a narrowly limited HCP range;
/// require the ordinary game window and basic stoppers in the outside suits.
export function responderNegativeDoubleGameNtApplies (_call: Call, context: RuleEvalContext): AppliesWhenResult {
  const info = getNegativeDoubleResponderRebidInfo(context.dealer, context.auction);
  if (info === null) return { success: false, telemetryLines: ['Not a reviewed negative-Double continuation.'] };
  const f = context.handFacts;
  const nt = info.kind === 'minimumNt';
  const range = nt ? minimumNtStrength(f.hcp, 12, 14) : undefined;
  const major = info.opening === 'H' || info.opening === 'S';
  const knownMajorFit = major && f.lengths[info.opening] >= 3;
  const rebidSuit = nt ? null : info.rebid[1] as Suit;
  const outside = nt ? [] : (['C', 'D', 'H', 'S'] as Suit[]).filter((suit) =>
    suit !== info.opening && suit !== rebidSuit);
  const missingStoppers = outside.filter((suit) => !hasBasicSuitStopper(context, suit));
  const strength = f.hcp >= 13 && (range !== undefined ? !range.slamPossible : f.hcp <= 16);
  const success = strength && f.balanced && !knownMajorFit && missingStoppers.length === 0;
  const requirements: NonNullable<CallEvidence['requirements']> = [
    { kind: 'hcp', actual: f.hcp, min: 13, max: nt ? 18 : 16, passed: strength },
    { kind: 'balanced', actual: f.balanced, passed: f.balanced },
    ...outside.map((suit) => ({ kind: 'stopper' as const, suit, passed: !missingStoppers.includes(suit) })),
    ...(major ? [{ kind: 'partnerSupport' as const, suit: info.opening,
      actual: f.lengths[info.opening], max: 2, passed: !knownMajorFit }] : []),
  ];
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: natural 3NT after negative Double and ${info.rebid}; ${f.hcp} HCP.`,
  ], callEvidence: { requirements, naturalResponderRebid: {
    kind: 'negativeDouble', decision: 'gameNt', hcp: f.hcp, lengthPoints: f.totalPointsWLength,
    supportPoints: f.totalPointsWShortage, balanced: f.balanced, openingSuit: info.opening,
    responseSuit: null, rebidSuit, openingLength: f.lengths[info.opening], responseLength: 0,
    rebidLength: rebidSuit === null ? 0 : f.lengths[rebidSuit], openerRebid: info.rebid,
    missingStoppers, knownMajorFit,
    ...(range === undefined ? {} : { minimumNtStrength: range }), success,
  } } };
}

/// Natural NT continuations after a new minor response to one of a minor

/// A minimum natural 1NT rebid has a public HCP range; a suit repeat or raise
/// does not.  Use the conservative ordinary game window and both unbid major
/// stoppers for the latter.  The rule's auction and agreement select Standard
/// or the one-level response, independently of the original response length.
export function responderMinorNewSuitGameNtApplies (_call: Call, context: RuleEvalContext): AppliesWhenResult {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  const bids = opening === null ? [] : getOpeningPartnershipCalls(context.dealer, context.auction, opening.seat);
  const rebid = bids[2];
  const oneLevel = bids.length === 3 && bids[0] === '1C' && bids[1] === '1D';
  const twoLevel = bids.length === 3 && bids[0] === '1D' && bids[1] === '2C';
  if ((!oneLevel && !twoLevel) || (oneLevel && !['1NT', '2C', '2D'].includes(rebid)) ||
      (twoLevel && !['2D', '3C'].includes(rebid))) {
    return { success: false, telemetryLines: ['Not a reviewed natural minor-response continuation.'] };
  }
  const openingSuit = oneLevel ? 'C' : 'D';
  const responseSuit = oneLevel ? 'D' : 'C';
  const f = context.handFacts;
  const nt = rebid === '1NT';
  const rebidSuit = nt ? null : rebid[1] as Suit;
  const range = nt ? minimumNtStrength(f.hcp, 12, 14) : undefined;
  const missingStoppers = nt ? [] : (['H', 'S'] as Suit[]).filter((suit) => !hasBasicSuitStopper(context, suit));
  const success = f.balanced && f.hcp >= 13 &&
    (nt ? range?.slamPossible === false : f.hcp <= 16 && missingStoppers.length === 0);
  return {
    success,
    telemetryLines: [`${success ? 'PASS' : 'FAIL'}: natural 3NT after ${bids.join('–')}; ${f.hcp} HCP.`],
    callEvidence: { naturalResponderRebid: {
      kind: oneLevel ? 'minorOneLevel' : 'standardTwoLevel', decision: 'gameNt', hcp: f.hcp, lengthPoints: f.totalPointsWLength,
      supportPoints: f.totalPointsWShortage, balanced: f.balanced, openingSuit, responseSuit,
      rebidSuit, openingLength: f.lengths[openingSuit], responseLength: f.lengths[responseSuit],
      rebidLength: rebidSuit === null ? 0 : f.lengths[rebidSuit], openerRebid: rebid, missingStoppers,
      ...(range === undefined ? {} : { minimumNtStrength: range }), success,
    } },
  };
}

//// Responder after a direct 1NT-3M slam try and opener's side-control reply

/// Recognize the selected uncontested 1NT-3M-control auction, not a Jacoby transfer
/// completion or an ordinary three-level major response.  The prior control bid must
/// name a different suit economically below four of the agreed major; the opener's
/// rule already determined which A/K control to show.  We do not introduce slam replies.
export function responderAfterOneNtMajorSlamControl (context: RuleEvalContext): boolean {
  if (context.stage !== 'responderRebid') return false;
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null || opening.call !== '1NT' ||
      context.auction.length !== opening.index + 6) return false;
  const responseCall = context.auction[opening.index + 2];
  const controlCall = context.auction[opening.index + 4];
  if (context.auction[opening.index + 1] !== 'Pass' ||
      context.auction[opening.index + 3] !== 'Pass' ||
      context.auction[opening.index + 5] !== 'Pass' ||
      (responseCall !== '3H' && responseCall !== '3S') ||
      controlCall === undefined) return false;
  const response = parseSuitBid(responseCall);
  const control = parseSuitBid(controlCall);
  const game = parseSuitBid(`4${responseCall[1]}` as SuitBid);
  return response !== null && control !== null && game !== null &&
    control.strain !== 'NT' && control.strain !== response.strain &&
    cheapestBidInStrainAfter(response, control.strain) === controlCall &&
    compareSuitBids(control, game) < 0;
}

//// Responder's continuation after a notrump-opening convention

/// A shown Stayman major is the only suit to raise; a Jacoby completion is the only
/// major in which responder may rebid naturally. Prevent a fixed 3H/3S/4H/4S rule
/// from qualifying in the wrong denomination.
export function refineResponderNtConventionalMajor (calls: Call[], context: RuleEvalContext,
    level: 3 | 4): CallRefinementResult {
  const info = getResponderNtConvention(context);
  const wanted = info?.major === null || info === null ? null : `${level}${info.major}`;
  return { calls: wanted === null ? [] : calls.filter((call) => call === wanted),
           telemetryLines: [wanted === null ? 'No shown convention major.' :
             `Only ${wanted} describes the major established by this auction.`] };
}

/// Exact, deliberately limited continuations; high slam values and unusual 5-4 / 6-4
/// decisions retain the appropriate auction-specific boundary instead of a fake bid.
/// One-NT HCP windows track the already-selected 15-17 vs 16-18 response agreement.
/// A Jacoby-then-4M jump is treated as natural game placement only with Texas disabled;
/// when Texas is enabled, the fast game route is the *direct* Texas transfer.
export function responderNtConventionApplies (call: Call, context: RuleEvalContext,
    system: BiddingSystem, choice:
    'staymanInviteNt' | 'staymanGameNt' | 'staymanInviteMajor' | 'staymanGameMajor' |
    'stayman2NtGameNt' | 'stayman2NtGameMajor' |
    'transferPass' | 'transferInviteNt' | 'transferInviteMajor' | 'transferGameNt' |
    'transferGameMajor'): AppliesWhenResult {
  const info = getResponderNtConvention(context);
  if (info === null) return { success: false, telemetryLines: ['Not a completed NT convention.'] };
  const f = context.handFacts;
  const first = info.opening === '1NT';
  const shift = first ? oneNtResponseHcpShift(system, context) : 0;
  const invite = first && f.hcp >= 8 - shift && f.hcp <= 9 - shift;
  const game = first && f.hcp >= 10 - shift && f.hcp <= 15 - shift;
  const twoNtGame = !first && f.hcp >= 4 && f.hcp <= 10;
  const askedWithFourMajor = f.lengths.H === 4 || f.lengths.S === 4;
  const suitLength = info.major === null ? 0 : f.lengths[info.major];
  const otherMajor = info.major === 'H' ? 'S' : 'H';
  const noOtherFour = f.lengths[otherMajor] <= 3;
  const noVoid = f.voidCount === 0;
  const noFiveCardMajor = !f.hasFiveCardMajor;
  let success = false;
  switch (choice) {
    case 'staymanInviteNt': success = info.convention === 'stayman' && askedWithFourMajor && invite &&
      !info.matched && f.balanced && call === '2NT'; break;
    case 'staymanGameNt': success = info.convention === 'stayman' && askedWithFourMajor && game &&
      !info.matched && f.balanced && call === '3NT'; break;
    case 'staymanInviteMajor': success = info.convention === 'stayman' && askedWithFourMajor && invite &&
      info.matched && call === `3${info.major}`; break;
    case 'staymanGameMajor': success = info.convention === 'stayman' && askedWithFourMajor && game &&
      info.matched && call === `4${info.major}`; break;
    case 'stayman2NtGameNt': success = info.convention === 'stayman' && askedWithFourMajor && twoNtGame &&
      !info.matched && noVoid && noFiveCardMajor && call === '3NT'; break;
    case 'stayman2NtGameMajor': success = info.convention === 'stayman' && askedWithFourMajor && twoNtGame &&
      info.matched && call === `4${info.major}`; break;
    case 'transferPass': success = info.convention === 'jacoby' && call === 'Pass' &&
      suitLength >= 5 &&
      (first ? f.hcp <= 7 - shift : f.hcp <= 3); break;
    case 'transferInviteNt': success = info.convention === 'jacoby' && invite &&
      suitLength === 5 && noOtherFour && f.balanced && call === '2NT'; break;
    case 'transferInviteMajor': success = info.convention === 'jacoby' && invite &&
      suitLength >= 6 && call === `3${info.major}`; break;
    case 'transferGameNt': success = info.convention === 'jacoby' &&
      (first ? game : twoNtGame) && suitLength === 5 && noOtherFour &&
      (first ? f.balanced : f.balancedOrSemiBalanced) && call === '3NT'; break;
    case 'transferGameMajor': success = info.convention === 'jacoby' &&
      (first ? game : twoNtGame) && suitLength >= 6 && noOtherFour &&
      !system.texasTransfers && call === `4${info.major}`; break;
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${info.opening} ${info.convention} ${choice} ` +
    `after ${info.reply}; HCP ${f.hcp}, major length ${suitLength}, ` +
    `Texas ${system.texasTransfers}.`,
  ], callEvidence: { conventionalResponderRebid: {
    kind: 'ntConvention', decision: choice, hcp: f.hcp,
    supportPoints: f.totalPointsWShortage, balanced: f.balanced,
    opening: info.opening, openerRebid: info.reply, major: info.major,
    majorLength: suitLength, shortSuit: null, helpSuit: null,
    usefulHelp: false, fitFound: info.matched, success,
    // Retain the additional checks only for the relevant 2NT game decisions.
    ...(!first && info.convention === 'stayman' && choice === 'stayman2NtGameNt'
      ? { noVoid, noFiveCardMajor } : {}),
    ...(!first && info.convention === 'jacoby' && choice === 'transferGameNt'
      ? { balancedOrSemiBalanced: f.balancedOrSemiBalanced, noOtherFour } : {}),
  } } };
}




/// Recognize only the exact three partnership calls of an uncontested Stayman or
/// Jacoby-transfer sequence. The 1NT opening/overcall distinction matters: an opponent's
/// suit opening followed by our natural 1NT overcall is not an NT *opening* here.
/// Agreement filtering of the rules separately protects natural 2C/3C or 2D/3D uses when
/// the relevant convention is disabled.
export function getResponderNtConvention (context: RuleEvalContext):
    { opening: '1NT' | '2NT'; convention: 'stayman' | 'jacoby'; reply: Call;
      major: 'H' | 'S' | null; matched: boolean } | null {
  if (context.stage !== 'responderRebid') return null;
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null || (opening.call !== '1NT' && opening.call !== '2NT')) return null;
  const bids = getOpeningPartnershipCalls(context.dealer, context.auction, opening.seat);
  if (bids.length !== 3 || bids[0] !== opening.call) return null;
  const [ , response, reply ] = bids;
  const base = opening.call === '1NT' ? 2 : 3;
  const stayman = `${base}C`;
  if (response === stayman &&
      (reply === `${base}D` || reply === `${base}H` || reply === `${base}S`)) {
    const major = reply === `${base}H` ? 'H' : reply === `${base}S` ? 'S' : null;
    return { opening: opening.call, convention: 'stayman', reply,
             major, matched: major !== null && context.handFacts.lengths[major] >= 4 };
  }
  if (response === `${base}D` && reply === `${base}H`) {
    return { opening: opening.call, convention: 'jacoby', reply, major: 'H', matched: true };
  }
  if (response === `${base}H` && reply === `${base}S`) {
    return { opening: opening.call, convention: 'jacoby', reply, major: 'S', matched: true };
  }
  return null;
}

//// Responder after opener makes a game try following a simple major raise

/// The invitation belongs to the already established major fit, even when opener
/// used 2NT or a side suit to ask about game.
export function refineResponderMajorGameTry (calls: Call[], context: RuleEvalContext):
    CallRefinementResult {
  const info = getResponderAfterMajorGameTry(context);
  return { calls: info === null ? [] : calls.filter((call) =>
    call === `3${info.major}` || call === `4${info.major}`),
    telemetryLines: [info === null ? 'No qualifying major-fit game try.' :
      `The agreed suit is ${info.major}; responder may stop at three or accept at four.`] };
}

/// Responder's simple raise originally showed 6–10 *support* points.  With 9–10,
/// accept the 17–18-point opener invitation; with 6–7, decline. At eight points,
/// use help-suit working honors/shortness; without a named suit, either game or
/// partscore can be a sound judgment call. The inviting side suit is never trump.
export function responderMajorGameTryApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getResponderAfterMajorGameTry(context);
  const points = context.handFacts.totalPointsWShortage;
  const helped = info?.helpSuit !== null && info?.helpSuit !== undefined &&
    hasGameTrySuitHelp(context, info.helpSuit);
  const accept = points >= 9 || (points === 8 && (info?.kind === 'balanced' || helped));
  const decline = points <= 7 || (points === 8 && (info?.kind === 'balanced' || !helped));
  const success = info !== null && points >= 6 && points <= 10 &&
    (call === `4${info.major}` ? accept : call === `3${info.major}` && decline);
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${info?.kind ?? 'no'} game try, ` +
    `agreed ${info?.major ?? '-'}, help suit ${info?.helpSuit ?? '-'}, ` +
    `responder ${points} support points, help=${helped}, call=${call}.`,
  ], callEvidence: info === null ? undefined : { conventionalResponderRebid: {
    kind: 'majorGameTry', decision: call === `4${info.major}` ? 'accept' : 'decline',
    hcp: context.handFacts.hcp, supportPoints: points,
    balanced: context.handFacts.balanced, opening: `1${info.major}` as Call,
    openerRebid: info.kind === 'balanced' ? '2NT' : null,
    major: info.major, majorLength: context.handFacts.lengths[info.major],
    shortSuit: null, helpSuit: info.helpSuit, usefulHelp: helped,
    fitFound: true, success,
  } } };
}


/// An uncontested 1M–2M–(help suit or 2NT) auction is an invitation, not opener's
/// competitive 3M with a six-card suit.  Require the actual cheapest side-suit bid so
/// a jump or an unrelated natural rebid cannot accidentally inherit game-try meaning.
export function getResponderAfterMajorGameTry (context: RuleEvalContext):
    { major: 'H' | 'S'; kind: 'helpSuit' | 'balanced'; helpSuit: Suit | null } | null {
  const seq = getUncontestedThreeCallContinuation(context);
  if (seq === null || (seq.opening !== '1H' && seq.opening !== '1S')) return null;
  const major = seq.opening[1] as 'H' | 'S';
  if (seq.response !== `2${major}` || context.handFacts.lengths[major] < 3) return null;
  if (seq.rebid === '2NT') return { major, kind: 'balanced', helpSuit: null };
  const rebid = parseSuitBid(seq.rebid);
  const raise = parseSuitBid(seq.response);
  if (rebid === null || raise === null || rebid.strain === 'NT' ||
      rebid.strain === major ||
      cheapestBidInStrainAfter(raise, rebid.strain) !== seq.rebid ||
      // A genuine invitation must leave a legal 3M decline available.
      !isLegalCall(`3${major}` as Call, context.auction)) {
    return null;
  }
  return { major, kind: 'helpSuit', helpSuit: rebid.strain as Suit };
}

/// A help-suit game try asks for working values in the named suit, or useful
/// shortness for ruffing.  At an eight-point borderline, count A/K, a QJ
/// combination, or a singleton/void as useful assistance; a lone J or Q does
/// not by itself promise the help opener is looking for.
function hasGameTrySuitHelp (context: RuleEvalContext, suit: Suit): boolean {
  const cards = context.hand.cards.filter((card) => card.suit === suit);
  return cards.length <= 1 || cards.some((card) => card.rank === 'A' || card.rank === 'K') ||
    (cards.some((card) => card.rank === 'Q') && cards.some((card) => card.rank === 'J'));
}

/// Read the first three partnership calls only when all three intervening opponents Passed.
/// This prevents competitive auctions from inheriting uncontested game-try or convention meanings.
/// Also used by later splinter, jump-shift, strong-2C, and major-support continuations.
function getUncontestedThreeCallContinuation (context: AuctionEvalContext):
    { opening: Call; response: Call; rebid: Call } | null {
  if (context.stage !== 'responderRebid') return null;
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  if (opening === null) return null;
  const i = opening.index;
  if (context.auction.length !== i + 6 ||
      context.auction[i + 1] !== 'Pass' ||
      context.auction[i + 3] !== 'Pass' ||
      context.auction[i + 5] !== 'Pass') return null;
  const partnership = getOpeningPartnershipCalls(context.dealer, context.auction, opening.seat);
  if (partnership.length !== 3) return null;
  return { opening: partnership[0], response: partnership[1], rebid: partnership[2] };
}

//// Responder after opener makes a splinter agreeing responder's suit

/// With a normal response, opener's splinter has already forced the partnership to
/// game in the agreed major.  Return to 4M; stronger responder hands may merit slam
/// investigation, which this trainer leaves to the following scope boundary.
export function responderOpenerSplinterMajorGameApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getResponderAfterOpenerSplinter(context);
  const isMajor = info?.agreedSuit === 'H' || info?.agreedSuit === 'S';
  const support = info === null ? 0 : context.handFacts.lengths[info.agreedSuit];
  const supportMinimum = info?.responseKind === 'simpleMajorRaise' ? 3 : 4;
  const points = context.handFacts.totalPointsWShortage;
  const maximum = info?.responseKind === 'simpleMajorRaise' ? 10 : 12;
  const success = isMajor && support >= supportMinimum && points >= 6 && points <= maximum &&
    call === `4${info?.agreedSuit}`;
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: opener splinter agreeing ${info?.agreedSuit ?? '-'}, ` +
    `short suit ${info?.shortSuit ?? '-'}, response ${info?.responseKind ?? '-'}, ` +
    `support ${support}, support points ${points} (normal 6-${maximum}).`,
  ], callEvidence: info === null ? undefined : { conventionalResponderRebid: {
    kind: 'openerSplinter', decision: 'majorGame',
    hcp: context.handFacts.hcp, supportPoints: points,
    balanced: context.handFacts.balanced, opening: null, openerRebid: null,
    major: info.agreedSuit, majorLength: support, shortSuit: info.shortSuit,
    helpSuit: null, usefulHelp: false, fitFound: true, success,
  } } };
}

/// A splinter in support of responder's *major* always returns to that major for
/// ordinary game placement; do not bid opener's short side suit as a natural contract.
export function refineResponderOpenerSplinterMajorGame (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getResponderAfterOpenerSplinter(context);
  const game = info !== null && (info.agreedSuit === 'H' || info.agreedSuit === 'S')
    ? `4${info.agreedSuit}` : null;
  return { calls: game === null ? [] : calls.filter((call) => call === game),
    telemetryLines: [game === null ? 'No major agreed by an opener-side splinter.' :
      `Return to ${game} after opener's splinter in ${info!.shortSuit}.`] };
}


/// Recognize only the opener-side splinters the opener-rebid rules actually describe:
///   - 1m/1M – 1new-suit – double-jump into a different short suit, or
///   - 1M – 2M – single-jump into a different short suit.
/// In both cases the opening bidder promises four-card support for responder's new suit
/// (five-card trump support after the simple raise).  This helper recognizes the actual
/// auction, not the student's strength or any unannounced shortness in their hand.
export function getResponderAfterOpenerSplinter (context: AuctionEvalContext):
    { agreedSuit: Suit; shortSuit: Suit; responseKind: 'newSuit' | 'simpleMajorRaise' } | null {
  const seq = getUncontestedThreeCallContinuation(context);
  if (seq === null || ! /^1[CDHS]$/.test(seq.opening)) return null;
  const openingSuit = seq.opening[1] as Suit;
  const response = parseSuitBid(seq.response);
  const rebid = parseSuitBid(seq.rebid);
  if (response === null || rebid === null || response.strain === 'NT' ||
      rebid.strain === 'NT' || rebid.strain === openingSuit ||
      rebid.strain === response.strain) return null;
  const simpleMajorRaise = (openingSuit === 'H' || openingSuit === 'S') &&
    seq.response === `2${openingSuit}`;
  const newSuit = response.level === 1 && response.strain !== openingSuit &&
    responseJump(seq.opening as SuitBid, seq.response as SuitBid) === 0;
  if (!simpleMajorRaise && !newSuit) return null;
  const cheapest = cheapestBidInStrainAfter(response, rebid.strain);
  if (cheapest === null || rebid.level !== parseSuitBid(cheapest)!.level +
      (simpleMajorRaise ? 1 : 2)) return null;
  return { agreedSuit: (simpleMajorRaise ? openingSuit : response.strain) as Suit,
    shortSuit: rebid.strain as Suit,
    responseKind: simpleMajorRaise ? 'simpleMajorRaise' : 'newSuit' };
}

//// Responder after a classic strong jump-shift response

/// The jump shift established a game force and expressed slam interest.  Recognize
/// a known major fit regardless of responder's additional strength.  Recommending
/// stopping at a game already chosen by opener is a separate, minimum-strength decision.
export function responderAfterStrongJumpShiftApplies (call: Call, context: RuleEvalContext):
    AppliesWhenResult {
  const info = getResponderAfterStrongJumpShift(context);
  if (info === null) return { success: false, telemetryLines: ['Not a natural strong jump-shift continuation.'] };
  const f = context.handFacts;
  const pass = call === 'Pass';
  const hcp = { kind: 'hcp' as const, actual: f.hcp, min: 17,
    ...(pass ? { max: 18 } : {}), passed: f.hcp >= 17 && (!pass || f.hcp <= 18) };
  const requirements: NonNullable<CallEvidence['requirements']> = [hcp];
  const fits = (['H', 'S'] as const).map((suit) =>
    guaranteedFitRequirement(context, suit, info.majorMinimums[suit], 8));
  const knownMajorFit = fits.some((fit) => fit.partnerMinimum > 0 && fit.passed);
  const majorGame = info.rebid === '4H' || info.rebid === '4S';
  const majorFit = call === '3H' || call === '3S';
  const target = pass ? info.rebid : call;
  let success = false;
  if (majorFit || target === '4H' || target === '4S') {
    const fit = fits.find((item) => item.suit === target[1])!;
    requirements.push(fit);
    // Do not switch from one already-bid major game to another or select an independent
    // long-suit contract when opener has made no length promise in that suit.
    success = hcp.passed && fit.partnerMinimum > 0 && fit.passed &&
      (pass ? majorGame : !majorGame);
  } else if (target === '3NT') {
    requirements.push({ kind: 'balanced', actual: f.balanced, passed: f.balanced });
    // A known major fit takes precedence over the selected balanced NT placement.
    success = hcp.passed && f.balanced && !knownMajorFit &&
      (pass ? info.rebid === '3NT' : info.rebid === '2NT');
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: responder strong jump shift ${info.opening} / ` +
    `${info.response}, opener ${info.rebid} (${info.kind}); responder HCP ${f.hcp}, choice ${call}.`,
  ], callEvidence: { requirements, naturalResponderRebid: {
    kind: 'strongJumpShift', decision: pass ? 'passGame' :
      call === '3NT' ? 'gameNt' : majorFit ? 'majorFit' : 'majorGame',
    hcp: f.hcp, lengthPoints: f.totalPointsWLength, supportPoints: f.totalPointsWShortage,
    balanced: f.balanced, openingSuit: info.opening, responseSuit: info.response,
    rebidSuit: info.rebidSuit, openingLength: f.lengths[info.opening],
    responseLength: f.lengths[info.response],
    rebidLength: info.rebidSuit === null ? 0 : f.lengths[info.rebidSuit],
    knownMajorFit, openerRebid: info.rebid, success,
  } } };
}


/// Confirm a major opener has naturally shown, at the cheapest available three-level bid.
/// Public meaning is independent of whether responder actually holds the promised fit.
export function responderStrongJumpShiftMajorFitPublicMeaning (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getResponderAfterStrongJumpShift(context);
  const rebid = info === null ? null : parseSuitBid(info.rebid);
  if (info === null || rebid === null) {
    return { calls: [], telemetryLines: ['Not a natural strong jump-shift continuation.'] };
  }
  const confirmations = calls.filter((call) => {
    const suit = call === '3H' ? 'H' : call === '3S' ? 'S' : null;
    return suit !== null && (suit === info.opening || suit === info.rebidSuit) &&
      cheapestBidInStrainAfter(rebid, suit) === call;
  });
  return { calls: confirmations, telemetryLines: [`Economical major fit confirmations: ${confirmations.join(', ') || 'none'}.`] };
}

/// Natural game placements are meaningful only in the actual auction.  A major previously
/// shown by either partner is a natural denomination even if responder lacks a known fit.
export function responderStrongJumpShiftGamePublicMeaning (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getResponderAfterStrongJumpShift(context);
  if (info === null) return { calls: [], telemetryLines: ['Not a natural strong jump-shift continuation.'] };
  const shown = [info.opening, info.response, info.rebidSuit];
  const placements = calls.filter((call) =>
    ((call === '4H' || call === '4S') && shown.some((suit) => suit === call[1]) && info.rebid !== call) ||
    (info.rebid === '2NT' && call === '3NT') ||
    (call === 'Pass' && (info.rebid === '3NT' || info.rebid === '4H' || info.rebid === '4S')));
  return { calls: placements, telemetryLines: [`Reviewed game placements: ${placements.join(', ') || 'none'}.`] };
}

/// Recognize responder's *original* single-jump new-suit response, not opener's later
/// jump shift.  The opener rebid must be one of the natural continuations modeled for
/// this forcing response: an economical raise, repeat, second suit, or notrump rebid.
/// In reviewed sandwich competition the last opponent must have Passed.  The agreement
/// and public competitive rebid meaning are checked by the rules that use this helper.
/// Preserve opener's earlier length promises when adding a later natural description.
export function getResponderAfterStrongJumpShift (context: AuctionEvalContext):
    { opening: Suit; response: Suit; rebid: Call; rebidSuit: Suit | null;
      kind: 'raise' | 'repeat' | 'secondSuit' | 'notrump'; majorMinimums: Record<'H' | 'S', number> } | null {
  const sandwich = getSandwichResponderRebidInfo(context);
  const seq = getUncontestedThreeCallContinuation(context) ?? (sandwich?.advance === 'Pass' ? sandwich : null);
  if (seq === null || ! /^1[CDHS]$/.test(seq.opening)) return null;
  const response = parseSuitBid(seq.response);
  const rebid = parseSuitBid(seq.rebid);
  if (response === null || rebid === null || response.strain === 'NT' ||
      response.strain === seq.opening[1] ||
      responseJump(seq.opening as SuitBid, seq.response as SuitBid) !== 1) return null;
  const opening = seq.opening[1] as Suit;
  const responseSuit = response.strain as Suit;
  let kind: 'raise' | 'repeat' | 'secondSuit' | 'notrump';
  if (rebid.strain === responseSuit && rebid.level === response.level + 1) {
    kind = 'raise';
  } else if (cheapestBidInStrainAfter(response, rebid.strain) === seq.rebid) {
    kind = rebid.strain === 'NT' ? 'notrump' :
      rebid.strain === opening ? 'repeat' : 'secondSuit';
  } else {
    return null;
  }
  const rebidSuit = rebid.strain === 'NT' ? null : rebid.strain;
  // The five-card-major opening and strong jump-shift opener-rebid rules promise
  // 5+ originally, 6+ on a repeat, 4+ in a second suit, 3+ on a raise, and
  // at least two in each suit on a balanced or semi-balanced NT rebid.
  const majorMinimums = { H: 0, S: 0 };
  if (opening === 'H' || opening === 'S') majorMinimums[opening] = 5;
  if (rebidSuit === 'H' || rebidSuit === 'S') {
    const minimum = kind === 'repeat' ? 6 : kind === 'secondSuit' ? 4 : 3;
    majorMinimums[rebidSuit] = Math.max(majorMinimums[rebidSuit], minimum);
  } else if (kind === 'notrump') {
    // Only infer a game in a major that the partnership has actually shown.
    for (const suit of ['H', 'S'] as const) {
      if (suit === opening || suit === responseSuit) {
        majorMinimums[suit] = Math.max(majorMinimums[suit], 2);
      }
    }
  }
  return { opening, response: responseSuit, rebid: seq.rebid, rebidSuit, kind, majorMinimums };
}

//// Responder after strong 2C, Jacoby 2NT and splinter continuations

/// The minimum 2NT rebid after a waiting 2D is nonforcing, but a suit rebid is
/// forcing. After a positive response game is already forced. We implement only
/// obvious game placement, not a universal strong-two-clubs continuation system.
export function responderStrongTwoCDecisionApplies (_call: Call, context: RuleEvalContext,
    decision: 'passMinimumNt' | 'gameMinimumNt' | 'passGameNt' |
              'positiveGameNt' | 'positiveMajorGame'): AppliesWhenResult {
  const info = getResponderStrongTwoC(context);
  const f = context.handFacts;
  let success = false;
  if (info !== null) {
    switch (decision) {
      case 'passMinimumNt':
        success = !info.positive && info.rebid === '2NT' && f.hcp <= 2; break;
      case 'gameMinimumNt':
        success = !info.positive && info.rebid === '2NT' &&
          f.hcp >= 4 && f.hcp <= 9 && f.balanced; break;
      case 'passGameNt':
        success = !info.positive && info.rebid === '3NT' && f.hcp <= 7; break;
      case 'positiveGameNt':
        success = info.positive && info.rebid === '3NT' &&
          f.hcp >= 8 && f.hcp <= 10 && f.balanced; break;
      case 'positiveMajorGame':
        success = info.positive && (info.response === '2H' || info.response === '2S') &&
          info.rebid === `3${info.response[1]}` && f.hcp >= 8 && f.hcp <= 11 &&
          f.lengths[info.response[1] as Suit] >= 5; break;
    }
  }
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: strong 2C responder ${decision}; ` +
    `response ${info?.response ?? '-'}, rebid ${info?.rebid ?? '-'}, HCP ${f.hcp}.`,
  ], callEvidence: info === null ? undefined : { conventionalResponderRebid: {
    kind: 'strongTwoC', decision, hcp: f.hcp,
    supportPoints: f.totalPointsWShortage, balanced: f.balanced,
    opening: '2C', openerRebid: info.rebid, major:
      info.response === '2H' || info.response === '2S' ? info.response[1] as Suit : null,
    majorLength: info.response === '2H' || info.response === '2S' ?
      f.lengths[info.response[1] as Suit] : 0,
    shortSuit: null, helpSuit: null, usefulHelp: false,
    fitFound: info.response === '2H' || info.response === '2S', success,
  } } };
}

export function refineResponderStrongTwoCMajorGame (calls: Call[], context: AuctionEvalContext):
    CallRefinementResult {
  const info = getResponderStrongTwoC(context);
  const suit = info !== null && (info.response === '2H' || info.response === '2S')
    ? info.response[1] : null;
  return { calls: suit === null ? [] : calls.filter((call) => call === `4${suit}`),
    telemetryLines: [suit === null ? 'No positive major-suit response.' :
      `Keep four of the positive ${suit} major.`] };
}

export function getResponderStrongTwoC (context: AuctionEvalContext):
    { response: Call; rebid: Call; positive: boolean } | null {
  const seq = getUncontestedThreeCallContinuation(context);
  if (seq === null || seq.opening !== '2C' ||
      !['2D', '2H', '2S', '3C', '3D', '2NT'].includes(seq.response)) return null;
  return { response: seq.response, rebid: seq.rebid, positive: seq.response !== '2D' };
}

export function responderMajorSupportConventionApplies (call: Call, context: RuleEvalContext,
    system: BiddingSystem, decision: 'passGame' | 'returnToGame',
    kind: 'jacoby2NT' | 'splinter'): AppliesWhenResult {
  const info = getResponderMajorSupportConvention(context, system);
  const fitPoints = context.handFacts.totalPointsWShortage;
  const game = info === null ? null : `4${info.major}`;
  const atGame = info !== null && info.rebid === game;
  const majorFit = info !== null && context.handFacts.lengths[info.major] >= 4;
  const success = majorFit && info?.kind === kind && fitPoints >= 13 && fitPoints <= 15 &&
    (decision === 'passGame' ? atGame && call === 'Pass' :
     !atGame && call === game);
  return { success, telemetryLines: [
    `${success ? 'PASS' : 'FAIL'}: ${decision} after ${info?.kind ?? '-'}, ` +
    `opener ${info?.rebid ?? '-'}, major ${info?.major ?? '-'}, support points ${fitPoints}.`,
  ], callEvidence: info === null ? undefined : { conventionalResponderRebid: {
    kind: 'majorSupport', decision: `${kind}-${decision}`,
    hcp: context.handFacts.hcp, supportPoints: fitPoints,
    balanced: context.handFacts.balanced, opening: null,
    openerRebid: info.rebid, major: info.major,
    majorLength: context.handFacts.lengths[info.major],
    shortSuit: null, helpSuit: null, usefulHelp: false,
    fitFound: true, success,
  } } };
}

export function refineResponderSupportMajorGame (calls: Call[], context: AuctionEvalContext,
    system: BiddingSystem): CallRefinementResult {
  const info = getResponderMajorSupportConvention(context, system);
  return { calls: info === null ? [] : calls.filter((call) => call === `4${info.major}`),
    telemetryLines: [info === null ? 'No established Jacoby/splinter major fit.' :
      `Only game in the agreed ${info.major} major is considered.`] };
}

export function getResponderMajorSupportConvention (context: AuctionEvalContext,
    system: BiddingSystem):
    { kind: 'jacoby2NT' | 'splinter'; major: Suit; rebid: Call } | null {
  const sandwich = getSandwichResponderRebidInfo(context);
  const seq = getUncontestedThreeCallContinuation(context) ?? (sandwich?.advance === 'Pass' ? sandwich : null);
  if (seq === null || (seq.opening !== '1H' && seq.opening !== '1S')) return null;
  const major = seq.opening[1] as Suit;
  if (seq.response === '2NT' && system.majorGameForceWithSupport === 'jacoby2NT' &&
      /^3([CDHS]|NT)$|^4[CDHS]$/.test(seq.rebid)) {
    return { kind: 'jacoby2NT', major, rebid: seq.rebid };
  }
  const response = parseSuitBid(seq.response);
  if (system.splinters && response !== null && response.strain !== 'NT' &&
      response.strain !== major && responseJump(seq.opening as '1H' | '1S', seq.response as SuitBid) === 2 &&
      /^([34])([CDHS])$/.test(seq.rebid)) {
    return { kind: 'splinter', major, rebid: seq.rebid };
  }
  return null;
}
