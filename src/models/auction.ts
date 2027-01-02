/// Shared bridge-auction parsing, seat navigation, and auction-shape helpers, queries about calls
/// in auction contest and fundamental fetchers.
///

import { STRAIN_ORDER, type AdvancerCallKind, type BidStage, type BiddingSystem,
         type Call, type DirectInterference, type Strain, type SuitBid } from './bidding-types';
import { SEATS, type Seat, type Suit } from './cards';

/// OpeningBidInfo identifies the auction's first contract bid.
///
export interface OpeningBidInfo {
  // Zero-based index of the opening bid in the full auction model.
  index: number;
  // Seat that made the opening bid.
  seat: Seat;
  // First contract bid in the auction.  SuitBid includes notrump bids.
  call: SuitBid;
}

/// ParsedSuitBid is structure vs Call type which is a string of level and suit.
export interface ParsedSuitBid {
  level: number;
  strain: Strain;
}

/// PartnerOneNtSuitInterference identifies a natural two-level suit bid over partner's natural 1NT.
/// Partner could have opened or overcalled.  opponentOpening is non-null when partner's 1NT was an
/// overcall rather than an opening bid.
export interface PartnerOneNtSuitInterference {
  interference: ParsedSuitBid;
  opponentOpening: ParsedSuitBid | null;
}

/// getNextBiddingRuleStage selects the bidding-rule stage for the next physical turn, using the
/// opening bid's seat and position and the subsequent auction calls.  The opening bid need not be
/// the dealer's first call.  The stage can vary for a given seat, for example, opener+3 could be
/// advancing, balancing, or sandwich overcalling.  Stages identify rule buckets, not recommended
/// bids or which individual rules will qualify.  Return null when the next turn's auction context
/// maps to no modeled bidding-rule stage; this does not imply the real bridge auction or preset
/// practice exercise has ended.
///
export function getNextBiddingRuleStage (dealer: Seat, auction: Call[],
                                         system: BiddingSystem): BidStage | null {
  if (auctionIsComplete(auction)) return null;
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null) {
    return 'opening';
  }
  const overcallIndex = opening.index + 1;
  const overcall = auction[overcallIndex];
  // Exact displacement from the opening bid determines both the bidding seat and its physical turn
  // relative to opener.
  if (auction.length === overcallIndex) {
    return 'overcalling';
  }
  if (auction.length === opening.index + 2) {
    return 'responding';
  }
  if (auction.length === opening.index + 3) {
    if (overcall !== undefined && (isContractBid(overcall) || overcall === 'Double')) {
      return 'advancing';
    }
    // The fourth player may reopen after the opening bidder's partner and the direct
    // overcaller have passed.  This is a first balancing decision, not an advancer rebid.
    const opened = parseSuitBid(opening.call);
    if (overcall === 'Pass' && opened !== null && opened.level === 1 && opened.strain !== 'NT') {
      const response = auction[opening.index + 2];
      if (response === 'Pass') return 'balancing';
      if (response !== undefined && isContractBid(response) &&
          isLegalCall(response, auction.slice(0, opening.index + 2))) {
        return 'sandwichOvercalling';
      }
    }
  }
  // A legal non-Pass call by the fourth seat after opening-pass-response establishes sandwich
  // interference.  Identify the bidding stage for the current seat based on the number of calls
  // since the opening bid.  Determining what those calls mean and which bidding rules apply is the
  // responsibility of the evaluator.
  const opened = parseSuitBid(opening.call);
  const response = auction[opening.index + 2];
  const sandwichCall = auction[opening.index + 3];
  if (opened !== null && opened.level === 1 && opened.strain !== 'NT' && overcall === 'Pass' &&
      response !== undefined && isContractBid(response) &&
      isLegalCall(response, auction.slice(0, opening.index + 2)) &&
      sandwichCall !== undefined && sandwichCall !== 'Pass' &&
      isLegalCall(sandwichCall, auction.slice(0, opening.index + 3))) {
    switch (auction.length - opening.index) {
      case 4: return 'openerRebid';
      case 5: return 'sandwichAdvancing';
      case 6: return 'responderRebid';
      case 7: return 'sandwichOvercallerRebid';
      default: return null;
    }
  }
  // The direct overcaller's second turn occurs five calls after the opening bid.
  // Only selected overcaller-rebid meanings are supported.
  if (auction.length === opening.index + 5 &&
      overcall !== undefined && (isContractBid(overcall) || overcall === 'Double')) {
    return 'overcallerRebid';
  }
  // Competitive opener rebids are admitted deliberately rather than by removing the general
  // competition guard.  This treatment recognizes only reviewed responder/advancer patterns with
  // explicit opener continuations.  Rule-context matching supplies a second guard so unrelated
  // uncontested opener-rebid meanings still cannot leak into these auctions.
  const responder = getPartnerSeat(opening.seat);
  const opponentsBid = auction.some((call, index) =>
    index > opening.index && (isContractBid(call) || call === 'Double') &&
    getSeatAtOffset(dealer, index) !== opening.seat &&
    getSeatAtOffset(dealer, index) !== responder);
  const partnershipCalls = getOpeningPartnershipCalls(dealer, auction, opening.seat);
  const nextSeat = getNextSeat(dealer, auction);
  if (nextSeat === opening.seat) {
    // Competitive opener turns are recognized from the physical four-call round, including a
    // responder Pass that is intentionally absent from partnershipCalls.  The competitive gate
    // still admits only reviewed responder/advancer patterns.
    if (opponentsBid) {
      return isSupportedCompetitiveOpenerRebid(dealer, auction, opening, system)
        ? 'openerRebid' : null;
    }
    if (partnershipCalls.length === 2) {
      return 'openerRebid';
    }
  }
  if (opponentsBid) {
    return nextSeat === responder && getNegativeDoubleResponderRebidInfo(dealer, auction) !== null
      ? 'responderRebid' : null;
  }
  if (nextSeat === responder && partnershipCalls.length === 3) {
    return 'responderRebid';
  }
  return null;
} // getNextBiddingRuleStage()

/// getNegativeDoubleResponderRebidInfo recognizes auctions in which opener rebids either a natural
/// minimum 1NT (12-14 HCP) or an implied minor at the cheapest available level when both majors
/// have been bid, and responder bid negative double.  For example, it matches the these auction
/// sequences leading to responder's second bid after a first negative Double bid:
///   1D - 1S - Double - Pass - 1NT - Pass
///   1H - 1S - Double - Pass - 2D - Pass
///
/// Both opponents must have passed after the Double.  Used to identify the responder-rebid stage
/// and determine the applicable natural notrump continuation and scope boundary.  Examines only the
/// public auction, not either partner's hand.  Return null for further interference or other
/// unsupported opener rebids.
///
export function getNegativeDoubleResponderRebidInfo (dealer: Seat, auction: Call[]):
    { opening: Suit; overcall: Suit; rebid: Call; kind: 'minimumNt' | 'minimumMinor' } | null {
  const info = getOpeningCallInfo(dealer, auction);
  if (info === null || auction.length !== info.index + 6 ||
      getDirectInterference(dealer, auction) !== 'suitOvercall') return null;
  const i = info.index;
  const opening = parseSuitBid(info.call);
  const overcall = parseSuitBid(auction[i + 1]!);
  const rebid = auction[i + 4];
  if (opening === null || opening.level !== 1 || opening.strain === 'NT' ||
      overcall === null || overcall.strain === 'NT' || overcall.level > 2 ||
      auction[i + 2] !== 'Double' || auction[i + 3] !== 'Pass' ||
      auction[i + 5] !== 'Pass' || rebid === undefined ||
      !isLegalCall(rebid, auction.slice(0, i + 4))) return null;
  if (rebid === '1NT') {
    return { opening: opening.strain, overcall: overcall.strain, rebid, kind: 'minimumNt' };
  }
  const minor = parseSuitBid(rebid);
  if ((opening.strain !== 'H' && opening.strain !== 'S') ||
      (overcall.strain !== 'H' && overcall.strain !== 'S') ||
      minor === null || (minor.strain !== 'C' && minor.strain !== 'D') ||
      cheapestBidInStrainAfter(overcall, minor.strain) !== rebid) return null;
  return { opening: opening.strain, overcall: overcall.strain, rebid, kind: 'minimumMinor' };
}

/// isSupportedCompetitiveOpenerRebid determines whether the app provides bidding guidance for
/// opener's first rebid after direct opposing interference.  Coverage depends on the combination of
/// opening bid, overcall, response, and advance.  This serves two purposes: identifying the bidding
/// stage and restricting consideration of opener-rebid rules to competitive auction contexts we
/// support.
///
/// The app covers a wider range of auctions when advancer Passes.  Further opposing competition is
/// supported only for specific combinations of responder and advancer calls.
///
/// Returning true means the opener-rebid rules should be considered, not that any particular rebid
/// qualifies or that a recommendation is possible.
///
/// WARNING: When adding or extending competitive opener-rebid rules, review this function as well.
/// Otherwise, new rules may never be reached, or existing rules may be evaluated in auction
/// contexts for which they were not designed.
///
function isSupportedCompetitiveOpenerRebid (dealer: Seat, auction: Call[],
    opening: OpeningBidInfo, system: BiddingSystem): boolean {
  if (auction.length !== opening.index + 4) {
    return false;
  }
  const openingBid = parseSuitBid(opening.call);
  const overcall = auction[opening.index + 1];
  const response = auction[opening.index + 2];
  const advance = auction[opening.index + 3];
  if (openingBid === null || overcall === undefined || response === undefined ||
      advance === undefined) {
    return false;
  }
  // After a one-level suit opening, recognize natural responses and artificial continuations for
  // which opener has bidding guidance in competition.  Consider advancer's actual call and level,
  // not just the compact partnership auction.
  if (openingBid.level === 1 && openingBid.strain !== 'NT') {
    const interference = getDirectInterference(dealer, auction);
    if (interference === 'suitOvercall') {
      const overcallBid = parseSuitBid(overcall);
      if (overcallBid === null || overcallBid.strain === 'NT') return false;
      const advancerKind = getAdvancerCallKindForOpenerRebid(dealer, auction);
      if (response === 'Pass') {
        // Reopening after responder declines to act is a separate competitive-judgment family.
        // Admit the Pass-Pass auction only so the evaluator can emit explicit boundary guidance.
        return advance === 'Pass';
      }
      if (response === 'Double') {
        // Responder's negative Double already has a modeled meaning.  Admit only fourth-seat
        // actions whose physical level also matches the advancing treatment: Pass/support raises,
        // a selected two-level side suit, natural NT through 2NT, the cheapest strong support
        // cuebid, or Redouble.  Same-category higher calls must not silently expand the family.
        if (advancerKind === 'pass' || advancerKind === 'raise' ||
            advancerKind === 'preemptiveRaise' || advancerKind === 'redouble') {
          return true;
        }
        const advanceBid = parseSuitBid(advance);
        if (advanceBid === null) return false;
        if (advancerKind === 'newSuit') return advanceBid.level === 2;
        if (advancerKind === 'notrump') return advanceBid.level <= 2;
        return advancerKind === 'cuebid' &&
          cheapestBidInStrainAfter(overcallBid, openingBid.strain) === advance;
      }
      const responseBid = parseSuitBid(response);
      if (responseBid === null) return false;
      if (responseBid.strain === 'NT') {
        if (advance === 'Pass') return responseBid.level >= 1 && responseBid.level <= 3;
        // Advancer may make the ordinary cheapest raise of their natural overcall
        // after responder's natural 1NT; later NT competition remains unmodeled.
        return responseBid.level === 1 && advancerKind === 'raise' &&
          cheapestBidInStrainAfter(responseBid, overcallBid.strain) === advance;
      }
      // Ordinary simple raises retain their existing natural continuations.  This also recognizes
      // advancer's cheapest artificial cuebid of opener's suit, without treating it as natural.
      if (responseBid.strain === openingBid.strain && responseBid.level === 2) {
        if (advancerKind === 'cuebid') {
          return cheapestBidInStrainAfter(responseBid, openingBid.strain) === advance;
        }
        if (advancerKind === 'pass' || advancerKind === 'raise' ||
            advancerKind === 'responsiveDouble') {
          return true;
        }
        if (advancerKind === 'preemptiveRaise') {
          return overcallBid.level === 1;
        }
        if (advancerKind === 'newSuit') {
          const advanceBid = parseSuitBid(advance);
          return advanceBid !== null && advanceBid.level >= 2 && advanceBid.level <= 3;
        }
        return false;
      }
      if (advance === 'Pass' && responseBid.strain === openingBid.strain) {
        // Responder's competitive jump raise is preemptive rather than invitational.  A direct
        // four-of-a-major raise is the shared long-fit preemptive game raise.
        return responseBid.level === 3 ||
          (responseBid.level === 4 && (openingBid.strain === 'H' || openingBid.strain === 'S'));
      }
      if (advance !== 'Pass') {
        // Responder's natural three-level new suit is game forcing.  An ordinary
        // raise of advancer's original suit cannot cancel that commitment.
        if (responseBid.level === 3 && responseBid.strain !== openingBid.strain &&
            responseBid.strain !== overcallBid.strain &&
            cheapestBidInStrainAfter(overcallBid, responseBid.strain) === response &&
            (advancerKind === 'raise' || advancerKind === 'preemptiveRaise')) {
          return true;
        }
        // Natural forcing responder suits can continue through selected natural advancer action.
        // Same-looking artificial responder cuebids remain excluded by the strain checks below.
        const forcingNaturalSuit = responseBid.strain !== openingBid.strain &&
          responseBid.strain !== overcallBid.strain &&
          (responseBid.level === 1 || responseBid.level === 2) &&
          cheapestBidInStrainAfter(overcallBid, responseBid.strain) === response;
        if (! forcingNaturalSuit) return false;
        if (advancerKind === 'raise' || advancerKind === 'preemptiveRaise') return true;
        if (advancerKind !== 'newSuit') return false;
        const advanceBid = parseSuitBid(advance);
        return advanceBid !== null && advanceBid.level >= 1 && advanceBid.level <= 3;
      }
      if (responseBid.strain === overcallBid.strain) {
        return cheapestBidInStrainAfter(overcallBid, overcallBid.strain) === response;
      }
      if (responseBid.strain === openingBid.strain) return false;
      if (responseBid.level === 1) return true;
      return (responseBid.level === 2 || responseBid.level === 3) &&
        cheapestBidInStrainAfter(overcallBid, responseBid.strain) === response;
    } // interference was suit overcall
    if (interference === 'jumpSuitOvercall') {
      // The app reviews the first opener continuation after responder's selected action and
      // advancer Pass.  Reopening after responder Pass and later competition stay separate.
      if (advance !== 'Pass' || response === 'Pass') return false;
      const overcallBid = parseSuitBid(overcall);
      if (overcallBid === null || overcallBid.strain === 'NT' ||
          (overcallBid.level !== 2 && overcallBid.level !== 3)) return false;
      if (response === 'Double') return true;
      const responseBid = parseSuitBid(response);
      if (responseBid === null) return false;
      if (responseBid.strain === 'NT') return response === '2NT' || response === '3NT';
      if (responseBid.strain === openingBid.strain) {
        return (responseBid.level === 3 &&
                cheapestBidInStrainAfter(overcallBid, openingBid.strain) === response) ||
          (responseBid.level === 4 && (openingBid.strain === 'H' || openingBid.strain === 'S'));
      }
      if (responseBid.strain === overcallBid.strain) {
        return overcallBid.level === 2 && responseBid.level === 3 &&
          (openingBid.strain === 'H' || openingBid.strain === 'S') &&
          cheapestBidInStrainAfter(overcallBid, overcallBid.strain) === response;
      }
      return (responseBid.level === 2 || responseBid.level === 3) &&
        cheapestBidInStrainAfter(overcallBid, responseBid.strain) === response;
    } // interference was jump in a suit
    if (interference === 'takeoutDouble') {
      const responseBid = parseSuitBid(response);
      if (advance !== 'Pass') {
        if (response === 'Redouble') {
          // Advancer's selected weak runout is the cheapest natural unbid suit through level two.
          const advanceBid = parseSuitBid(advance);
          return advanceBid !== null && advanceBid.strain !== 'NT' &&
            advanceBid.strain !== openingBid.strain && advanceBid.level <= 2 &&
            cheapestBidInStrainAfter(openingBid, advanceBid.strain) === advance;
        }
        if (responseBid === null || responseBid.strain === 'NT') return false;
        const advancerKind = getAdvancerCallKindForOpenerRebid(dealer, auction);
        // Responder's ordinary simple raise keeps the selected continuations already modeled.
        if (responseBid.strain === openingBid.strain && responseBid.level === 2) {
          if (advancerKind === 'cuebid') {
            return cheapestBidInStrainAfter(responseBid, openingBid.strain) === advance;
          }
          if (advancerKind === 'responsiveDouble') return true;
          if (advancerKind !== 'newSuit') return false;
          const advanceBid = parseSuitBid(advance);
          return advanceBid !== null && advanceBid.level >= 2 && advanceBid.level <= 3;
        }
        // A one-level natural new suit retains its ordinary one-round force after the Double.
        // Admit only a modeled natural advancer suit; cuebids remain a separate family.
        const forcingNaturalSuit = responseBid.strain !== openingBid.strain &&
          responseBid.level === 1 &&
          cheapestBidInStrainAfter(openingBid, responseBid.strain) === response;
        if (! forcingNaturalSuit || advancerKind !== 'newSuit') return false;
        const advanceBid = parseSuitBid(advance);
        return advanceBid !== null && advanceBid.level >= 1 && advanceBid.level <= 3;
      }
      if (response === 'Pass') return true;
      if (response === 'Redouble' || response === '1NT' || response === '2NT') return true;
      if (responseBid === null || responseBid.strain === 'NT') return false;
      // Shared simple raises and weak competitive actions are nonforcing.  One-level new suits
      // retain their ordinary force; two-/three-level weak actions get explicit Pass continuations.
      if (responseBid.strain === openingBid.strain) {
        return responseBid.level === 2 || responseBid.level === 3;
      }
      return responseBid.level >= 1 && responseBid.level <= 3;
    } // interference was takeout double
    if (interference === 'notrumpOvercall' && advance === 'Pass') {
      if (response === 'Pass') return true;
      const responseBid = parseSuitBid(response);
      if (responseBid === null || responseBid.strain === 'NT') return false;
      if (responseBid.strain === openingBid.strain) {
        return responseBid.level === 2 || responseBid.level === 3 ||
          (responseBid.level === 4 && (openingBid.strain === 'H' || openingBid.strain === 'S'));
      }
      return responseBid.level === 2;
    }
    return false;
  } // opening was 1 level suit
  // Natural two-level interference over our 1NT has selected continuations after Double, a natural
  // suit, 2NT invitation, or 3NT signoff.  An opposing raise after a natural suit is recognized
  // only in DONT-off, to reach judgment guidance.
  if (opening.call === '1NT') {
    const overcallBid = parseSuitBid(overcall);
    if (overcallBid === null || overcallBid.level !== 2 || overcallBid.strain === 'NT') {
      return false;
    }
    if (advance === 'Pass') {
      if (response === 'Double' || response === '2NT' || response === '3NT') return true;
      const responseBid = parseSuitBid(response);
      return responseBid !== null && responseBid.strain !== 'NT' &&
        responseBid.strain !== overcallBid.strain &&
        (responseBid.level === 2 || responseBid.level === 3) &&
        cheapestBidInStrainAfter(overcallBid, responseBid.strain) === response;
    }
    // After a negative Double, retain the existing reviewed opposing raise.
    if (response === 'Double' && advance === `3${overcallBid.strain}`) return true;
    // After a natural suit response, DONT-off also recognizes the opposing
    // three-level raise, but offers judgment guidance rather than a forced bid.
    if (system.dont !== false || advance !== `3${overcallBid.strain}` ||
        !isLegalCall(advance, auction.slice(0, opening.index + 3))) return false;
    const responseBid = parseSuitBid(response);
    return responseBid !== null && responseBid.strain !== 'NT' &&
      responseBid.strain !== overcallBid.strain &&
      (responseBid.level === 2 || responseBid.level === 3) &&
      cheapestBidInStrainAfter(overcallBid, responseBid.strain) === response;
  } // opening was 1NT
  return false;
} //isSupportedCompetitiveOpenerRebid()

/// getAdvancerCallKindForOpenerRebid classifies advancer's call from the public auction before
/// opener's first rebid.  The same literal bid may be a simple raise, preemptive raise, new suit,
/// or artificial cuebid, depending on the preceding calls.  Centralize this interpretation for
/// stage determination, rule-context matching, and opener-rebid requirements.  This classification
/// does not establish whether the advance qualified or whether opener has a supported rebid.
///
export function getAdvancerCallKindForOpenerRebid (dealer: Seat, auction: Call[]):
    AdvancerCallKind | null {
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null || auction.length !== opening.index + 4) return null;
  const openingBid = parseSuitBid(opening.call);
  const overcall = auction[opening.index + 1];
  const response = auction[opening.index + 2];
  const advance = auction[opening.index + 3];
  if (openingBid === null || overcall === undefined || response === undefined ||
      advance === undefined) {
    return null;
  }
  // Existing quiet opener rules also require a physical fourth-seat Pass.  Other
  // fourth-seat calls are direct advances only when the direct opponent intervened.
  if (advance === 'Pass') return 'pass';
  if (overcall === 'Pass') return null;
  if (advance === 'Double') return 'responsiveDouble';
  if (advance === 'Redouble') return 'redouble';
  const advanceBid = parseSuitBid(advance);
  if (advanceBid === null) return 'other';
  if (advanceBid.strain === 'NT') return 'notrump';
  const interference = getDirectInterference(dealer, auction);
  if (interference === 'suitOvercall') {
    const overcallBid = parseSuitBid(overcall);
    if (overcallBid === null || overcallBid.strain === 'NT') return 'other';
    const responseBid = parseSuitBid(response);
    const responderNaturalSuit = responseBid !== null && responseBid.strain !== 'NT' &&
      responseBid.strain !== openingBid.strain && responseBid.strain !== overcallBid.strain;
    // Once responder has introduced a suit naturally, advancer naming that opponent suit is not
    // another natural new suit.  Keep it with the artificial/cuebid side of the model.
    if (responderNaturalSuit && advanceBid.strain === responseBid.strain) return 'cuebid';
    if (advanceBid.strain === openingBid.strain) return 'cuebid';
    if (advanceBid.strain !== overcallBid.strain) return 'newSuit';
    const previousContract = responseBid ?? overcallBid;
    const cheapestRaise = cheapestBidInStrainAfter(previousContract, overcallBid.strain);
    if (cheapestRaise === advance) return 'raise';
    const cheapestRaiseBid = cheapestRaise === null ? null : parseSuitBid(cheapestRaise);
    return cheapestRaiseBid !== null && advanceBid.level === cheapestRaiseBid.level + 1
      ? 'preemptiveRaise'
      : 'other';
  }
  if (interference === 'takeoutDouble') {
    const responseBid = parseSuitBid(response);
    const responderNaturalSuit = responseBid !== null && responseBid.strain !== 'NT' &&
      responseBid.strain !== openingBid.strain;
    if (responderNaturalSuit && advanceBid.strain === responseBid.strain) return 'cuebid';
    return advanceBid.strain === openingBid.strain ? 'cuebid' : 'newSuit';
  }
  return 'other';
} //getAdvancerCallKindForOpenerRebid

/// getSandwichCallForOpenerRebid returns the sandwich-seat call when opener is about to make their
/// first rebid.  Require a one-level suit opening, a Pass by the direct overcalling seat, a
/// contract bid by responder, and a non-Pass call by the sandwich seat.  Return null otherwise.  Do
/// not interpret the meaning of the sandwich call.
///
export function getSandwichCallForOpenerRebid (dealer: Seat, auction: Call[]): Call | null {
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null || ! /^1[CDHS]$/.test(opening.call) ||
      auction.length !== opening.index + 4 || auction[opening.index + 1] !== 'Pass') return null;
  const response = auction[opening.index + 2];
  const action = auction[opening.index + 3];
  return response !== undefined && isContractBid(response) && action !== undefined &&
    action !== 'Pass' ? action : null;
}

/// getOpponentNaturallyBidSuitsForOpenerRebid returns the suits the opponents have actually
/// introduced naturally before opener's second turn.  Artificial cuebids and Doubles do not add
/// a suit merely because they name or imply one.
///
export function getOpponentNaturallyBidSuitsForOpenerRebid (dealer: Seat, auction: Call[]): Suit[] {
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null) return [];
  const suits = new Set<Suit>();
  const interference = getDirectInterference(dealer, auction);
  if (interference === 'suitOvercall' || interference === 'jumpSuitOvercall') {
   const overcall = parseSuitBid(auction[opening.index + 1]!)!;
    suits.add(overcall.strain as Suit);
  }
  if (getAdvancerCallKindForOpenerRebid(dealer, auction) === 'newSuit') {
    const advance = parseSuitBid(auction[opening.index + 3]!)!;
    suits.add(advance.strain as Suit);
  }
  return [...suits];
}

/// getPartnerOneNtSuitInterference recognizes natural two-level interference: after our 1NT opening
/// DONT-on treats only direct 2S as natural, while DONT-off treats all four direct 2X overcalls as
/// natural.  After our natural 1NT overcall of a suit opening, responder's suit bid is natural in
/// either mode.
///
export function getPartnerOneNtSuitInterference (dealer: Seat, auction: Call[],
                                                 system: BiddingSystem):
    PartnerOneNtSuitInterference | null {
  const openingInfo = getOpeningCallInfo(dealer, auction);
  if (openingInfo === null) {
    return null;
  }
  const stage = getNextBiddingRuleStage(dealer, auction, system);
  if (stage === 'responding' && openingInfo.call === '1NT') {
    const interference = parseSuitBid(auction[openingInfo.index + 1] ?? 'Pass');
    // DONT-on 2C/2D/2H show two suits.  DONT-off natural 2X shows the named suit.
    // Partner opened 1NT, so there is no opposing opening bid to include.
    return interference !== null && interference.level === 2 &&
      interference.strain !== 'NT' && (!system.dont || interference.strain === 'S')
      ? { interference, opponentOpening: null }
      : null;
  }
  const opening = parseSuitBid(openingInfo.call);
  // Require partner's 1NT overcall of an opposing one-level suit opening.
  if (stage !== 'advancing' || opening!.level !== 1 ||
    opening!.strain === 'NT' || auction[openingInfo.index + 1] !== '1NT') {
    return null;
  }
  const interference = parseSuitBid(auction[openingInfo.index + 2] ?? 'Pass');
  return interference !== null && interference.level === 2 && interference.strain !== 'NT'
    ? { interference, opponentOpening: opening }
    : null;
} // getPartnerOneNtSuitInterference()

/// getDirectInterference classifies the opponent's first call immediately after opener's bid,
/// distinguishing natural suit overcalls, preemptive jumps, and a takeout double.
///
export function getDirectInterference (dealer: Seat, auction: Call[]): DirectInterference {
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null) {
    return 'none';
  }
  const action = auction[opening.index + 1];
  if (action === undefined || action === 'Pass') {
    return 'none';
  }
  if (action === 'Double') {
    return 'takeoutDouble';
  }
  const parsed = parseSuitBid(action);
  const openerBid = parseSuitBid(opening.call);
  const weakTwoOpening = ['2D', '2H', '2S'].includes(opening.call);
  if (parsed === null || openerBid === null || openerBid.strain === 'NT' ||
      (openerBid.level !== 1 && ! weakTwoOpening)) {
    return 'other';
  }
  if (parsed.strain === 'NT') {
    if (openerBid.level === 1) {
      return action === '1NT' ? 'notrumpOvercall' : 'other';
    }
    return action === '2NT' ? 'notrumpOvercall' : 'other';
  }
  if (parsed.strain === openerBid.strain) {
    return 'other';
  }
  const cheapest = cheapestBidInStrainAfter(openerBid, parsed.strain);
  return cheapest === action ? 'suitOvercall' : 'jumpSuitOvercall';
} // getDirectInterference()

/// isLegalCall determines whether the current bidder may legally make the proposed call.  Assume
/// the auction has not ended and the call is syntactically valid.  Pass is always allowed.  A
/// contract bid must outrank the previous contract bid, by level and strain.  A player may Double
/// an opponent's undoubled bid or Redouble an opponent's Double of their partnership's bid.  Does
/// not consider hand strength, partnership agreements, or bidding strategy.
///
export function isLegalCall (call: Call, auction: Call[]): boolean {
  if (call === 'Double') {
    const lastActionIndex = auction.findLastIndex((action) => action !== 'Pass');
    const lastAction = lastActionIndex < 0 ? undefined : auction[lastActionIndex];
    if (lastAction === undefined || ! isContractBid(lastAction)) {
      return false;
    }
    return lastActionIndex % 2 !== auction.length % 2;
  }
  if (call === 'Redouble') {
    const lastActionIndex = auction.findLastIndex((action) => action !== 'Pass');
    if (lastActionIndex < 0 || auction[lastActionIndex] !== 'Double') {
      return false;
    }
    const contractIndex = auction.findLastIndex((action) => isContractBid(action));
    return contractIndex >= 0 && contractIndex % 2 === auction.length % 2;
  }
  if (! isContractBid(call)) {
    return true;
  }
  for (let index = auction.length - 1; index >= 0; index -= 1) {
    const prior = auction[index];
    if (prior !== undefined && isContractBid(prior)) {
      return compareSuitBids(parseSuitBid(call)!, parseSuitBid(prior)!) > 0;
    }
  }
  return true;
} // isLegalCall()

/// getNextSeat returns the seat whose turn it is after the calls already in the auction.
///
export function getNextSeat (dealer: Seat, auction: Call[]): Seat {
  return getSeatAtOffset(dealer, auction.length);
}

export function auctionIsComplete (auction: Call[]): boolean {
  return auction.length >= 4 &&
    auction.slice(-3).every((call) => call === 'Pass');
}

/// getPartnerOpeningCall returns the opening bid only when the opener is the given seat's partner.
///
export function getPartnerOpeningCall (dealer: Seat, auction: Call[], seat: Seat): SuitBid | null {
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null || opening.seat !== getPartnerSeat(seat)) {
    return null;
  }
  return opening.call;
}

/// getResponderCall returns opener's partner's first physical call after the opening bid.
///
export function getResponderCall (dealer: Seat, auction: Call[]): Call | null {
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null) {
    return null;
  }
  // Find opener's partner's first turn after the opening, ignoring intervening opponent turns.
  const responderSeat = getPartnerSeat(opening.seat);
  for (let index = opening.index + 1; index < auction.length; index += 1) {
    if (getSeatAtOffset(dealer, index) === responderSeat) {
      return auction[index] ?? null;
    }
  }
  return null;
}

/// getOpeningCallInfo finds and returns the first contract bid, which seat bid it (north ,etc), and
/// the index into the auction for that bid.
///
export function getOpeningCallInfo (dealer: Seat, auction: Call[]): OpeningBidInfo | null {
  for (let index = 0; index < auction.length; index += 1) {
    const call = auction[index];
    if (call !== undefined && isContractBid(call)) {
      return { index, seat: getSeatAtOffset(dealer, index), call };
    }
  }
  return null;
}

/// isMajorOneNtForcing returns whether the bidding agreement for 1NT response to a major opening
/// bid is forcing, and the responder did not pass before partner opened.
///
export function isMajorOneNtForcing (dealer: Seat, auction: Call[], system: BiddingSystem): boolean {
  return system.majorOneNtResponse === 'forcing' && !responderPreviouslyPassed(dealer, auction);
}

/// responderPreviouslyPassed returns whehter responder passed before opener bid.
///
export function responderPreviouslyPassed (dealer: Seat, auction: Call[]): boolean {
  const opening = getOpeningCallInfo(dealer, auction);
  if (opening === null) return false;
  const responder = getPartnerSeat(opening.seat);
  return auction.some((call, index) => index < opening.index && call === 'Pass' &&
    getSeatAtOffset(dealer, index) === responder);
}

/// getOpeningPartnershipCalls returns the opening partnership's non-pass calls in auction order.
///
export function getOpeningPartnershipCalls (dealer: Seat, auction: Call[], openingSeat: Seat): Call[] {
  const partner = getPartnerSeat(openingSeat);
  const calls: Call[] = [];
  for (let index = 0; index < auction.length; index += 1) {
    const seat = getSeatAtOffset(dealer, index);
    const call = auction[index];
    if ((seat === openingSeat || seat === partner) && call !== undefined && call !== 'Pass') {
      calls.push(call);
    }
  }
  return calls;
}

export function getPartnerSeat (seat: Seat): Seat {
  if (seat === 'N') return 'S';
  if (seat === 'E') return 'W';
  if (seat === 'S') return 'N';
  return 'E';
}

/// getSeatAtOffset returns the seat at the given non-negative clockwise offset from the starting
/// seat.
///
export function getSeatAtOffset (startSeat: Seat, offset: number): Seat {
  const startIndex = SEATS.indexOf(startSeat);
  const seat = SEATS[(startIndex + offset) % SEATS.length];
  if (seat === undefined) {
    throw new Error(`Cannot derive seat for ${startSeat} and offset ${offset}.`);
  }
  return seat;
}

/// isContractBid returns whether a call is 1C..7NT and narrows it to SuitBid, which includes NT.
///
export function isContractBid (call: Call): call is SuitBid {
  if (call.length !== 2 && call.length !== 3) {
    return false;
  }
  const levelText = call.substring(0, 1);
  const strainText = call.substring(1);
  const level = Number(levelText);
  if (! Number.isInteger(level) || level < 1 || level > 7) {
    return false;
  }
  return strainText === 'C' || strainText === 'D' || strainText === 'H' || strainText === 'S' ||
         strainText === 'NT';
}

/// parseSuitBid returns the numeric level and strain of a contract bid; other bids return null.
///
export function parseSuitBid (call: Call): ParsedSuitBid | null {
  if (call === 'Pass' || call === 'Double' || call === 'Redouble') {
    return null;
  }
  return {
    level: Number(call.substring(0, 1)),
    strain: getStrainFromSuitBid(call),
  };
}

export function getStrainFromSuitBid (call: SuitBid): Strain {
  return call.substring(1) as Strain;
}

/// responseJump reports how many levels responder bid above the cheapest legal bid in the
/// same strain.  Zero is an ordinary non-jump response; one and two are single and double jumps.
/// Larger values are returned rather than being collapsed into the modeled 0/1/2 rule constraint.
///
export function responseJump (openingCall: SuitBid, responseCall: SuitBid): number {
  const opening = parseSuitBid(openingCall)!;
  const response = parseSuitBid(responseCall)!;
  const cheapest = cheapestBidInStrainAfter(opening, response.strain);
  if (cheapest === null) {
    return 0;
  }
  const cheapestLevel = parseSuitBid(cheapest)!.level;
  return response.level - cheapestLevel;
}

/// compareSuitBids compares contract bids in normal auction order: level first, then strain.
/// A negative result means a is lower than b, zero means equal, and a positive result means a is
/// higher than b.  This return shape is intended for Array.sort and explicit order comparisons.
///
export function compareSuitBids (a: ParsedSuitBid, b: ParsedSuitBid): number {
  if (a.level !== b.level) {
    return a.level - b.level;
  }
  return STRAIN_ORDER.indexOf(a.strain) - STRAIN_ORDER.indexOf(b.strain);
}

/// openerRebidIsReverse reports whether opener's cheapest rebid in a new suit forces responder
/// above two of opener's first suit to give simple preference.  This returns true based the rebid
/// pushing partner up a level, regardless of opener's points.  Bidding rules decide what strength a
/// reverse promises in the configured system.
///
export function openerRebidIsReverse (opening: ParsedSuitBid, response: ParsedSuitBid,
                                      rebid: ParsedSuitBid): boolean {
  // Verify new suitness
  if (opening.strain === 'NT' || rebid.strain === 'NT' || rebid.strain === opening.strain ||
      rebid.strain === response.strain) {
    return false;
  }
  // A jump in the new suit is not itself a reverse; compare the cheapest legal rebid in that suit.
  const cheapestSecondSuit = cheapestBidInStrainAfter(response, rebid.strain);
  if (cheapestSecondSuit === null) {
    return false;
  }
  const cheapestParsed = parseSuitBid(cheapestSecondSuit)!;
  if (rebid.level !== cheapestParsed.level) {
    return false;
  }
  // A reverse forces responder past the next level of opener's original suit.
  const returnToOpeningSuit = cheapestBidInStrainAfter(rebid, opening.strain);
  if (returnToOpeningSuit === null) {
    return false;
  }
  const returnParsed = parseSuitBid(returnToOpeningSuit)!;
  return returnParsed.level > opening.level + 1;
}

/// cheapestNewSuitBid returns the cheapest legal bid in the specified strain after opening, or null
/// if the strain is the same as opener's or no higher bid in that strain is possible.
///
export function cheapestNewSuitBid (opening: ParsedSuitBid, strain: Strain): SuitBid | null {
  if (strain === opening.strain) {
    return null;
  }
  return cheapestBidInStrainAfter(opening, strain);
}

/// cheapestBidInStrainAfter returns the lowest legal bid in strain above the previous bid.
///
export function cheapestBidInStrainAfter (previous: ParsedSuitBid, strain: Strain): SuitBid | null {
  let level = previous.level;
  if (STRAIN_ORDER.indexOf(strain) <= STRAIN_ORDER.indexOf(previous.strain)) {
    level += 1;
  }
  if (level > 7) {
    return null;
  }
  return `${level}${strain}` as SuitBid;
}


//// Preset practice auction

/// getRecordedPracticeCorrection returns the next preset call if it differs from the student's
/// legal call.  Assume the auction has followed the preset sequence so far.
///
export function getRecordedPracticeCorrection (auction: Call[], entered: Call,
                                               recorded?: Call[]): Call | null {
  if (recorded === undefined || ! isLegalCall(entered, auction)) return null;
  const expected = recorded[auction.length];
  if (expected === undefined || expected === entered ||
      ! isLegalCall(expected, auction)) {
    return null;
  }
  return expected;
}

/// A deliberately shortened lesson should finish without implying the bridge auction is over.
///
export function isPracticeSequenceComplete (auction: Call[], recorded?: Call[]): boolean {
  return recorded !== undefined && auction.length >= recorded.length &&
    recorded.every((call, index) => call === auction[index]);
}
