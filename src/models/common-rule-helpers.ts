/// Shared Auction and Valuation Helpers: refiners, applicability checks, and related helpers.

import { type AuctionEvalContext, type RuleEvalContext, type CallEvidence, type Call, type BiddingSystem } from './bidding-types';
import { getCardsForSuit, SUITS, type Suit } from './cards';
import { getOpeningCallInfo, getPartnerOpeningCall, getResponderCall, parseSuitBid, 
         type ParsedSuitBid } from './auction';



/// getNegativeDoubleImpliedSuits returns the unbid suits responder's negative Double asks partner
/// to consider.  When any unbid major exists, the major suit or suits are the primary implication;
/// only when neither unbid suit is a major does the treatment imply both minors.
export function getNegativeDoubleImpliedSuits (opening: ParsedSuitBid,
                                               overcall: ParsedSuitBid): Suit[] {
  const unbidSuits = SUITS.filter((suit) => suit !== opening.strain && suit !== overcall.strain);
  const unbidMajors = unbidSuits.filter((suit) => suit === 'H' || suit === 'S');
  return unbidMajors.length > 0 ? unbidMajors : unbidSuits;
}

export function getWeakTwoOpeningBid (context: AuctionEvalContext): ParsedSuitBid | null {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || opening.level !== 2 || opening.strain === 'C' || opening.strain === 'NT') {
    return null;
  }
  return opening;
}

export function getThreeLevelPreemptOpeningBid (context: AuctionEvalContext): ParsedSuitBid | null {
  const opening = getOpenerOpeningBid(context);
  if (opening === null || opening.level !== 3 || opening.strain === 'NT') {
    return null;
  }
  return opening;
}

export function getResponderBid (context: AuctionEvalContext): ParsedSuitBid | null {
  const call = getResponderCall(context.dealer, context.auction);
  return call === null ? null : parseSuitBid(call);
}

/// getOpenerOpeningBid parses the auction's opening contract bid for rule refiners.
///
export function getOpenerOpeningBid (context: AuctionEvalContext): ParsedSuitBid | null {
  const opening = getOpeningCallInfo(context.dealer, context.auction);
  return opening === null ? null : parseSuitBid(opening.call);
}

/// getPartnerOpeningBid parses partner's opening contract bid when a response rule needs it.
///
export function getPartnerOpeningBid (context: AuctionEvalContext): ParsedSuitBid | null {
  const opening = getPartnerOpeningCall(context.dealer, context.auction, context.seat);
  return opening === null ? null : parseSuitBid(opening);
}

/// Public minimum balanced 2NT after a Standard natural two-level response.
/// The alternate opening NT range changes the selected 1D–2C treatment only.
export function standardTwoLevelMinimumNtRange (context: AuctionEvalContext, system: BiddingSystem):
    { min: number; max: number } {
  const opening = getOpenerOpeningBid(context);
  const response = getResponderBid(context);
  const max = opening?.strain === 'D' && response?.level === 2 && response.strain === 'C' &&
    system.oneNtOpening === '16-18' ? 15 : 14;
  return { min: 12, max };
}

/// Record the guaranteed combined trump length from the bidder's cards and a reviewed
/// public partner promise supplied by the caller. Never inspect the partner's hand.
export function guaranteedFitRequirement (context: RuleEvalContext, suit: Suit,
    partnerMinimum: number, required: number):
    Extract<NonNullable<CallEvidence['requirements']>[number], { kind: 'guaranteedFit' }> {
  const ownLength = context.handFacts.lengths[suit];
  const combinedMinimum = ownLength + partnerMinimum;
  return { kind: 'guaranteedFit', suit, ownLength, partnerMinimum, combinedMinimum, required,
    passed: combinedMinimum >= required };
}

/// hasBasicSuitStopper uses one conservative, shared approximation for natural NT actions.
/// A, Kx, Qxx, or Jxxx counts; this does not promise a sure trick against any lead.
///
export function hasBasicSuitStopper (context: RuleEvalContext, suit: Suit): boolean {
  const cards = getCardsForSuit(context.hand, suit);
  const ranks = cards.map((card) => card.rank);
  return ranks.includes('A') || (cards.length >= 2 && ranks.includes('K')) ||
    (cards.length >= 3 && ranks.includes('Q')) ||
    (cards.length >= 4 && ranks.includes('J'));
}


/// Evaluate protection opposite a publicly balanced natural NT hand.  The caller
/// supplies only stoppers promised before the current turn and any genuine long suit
/// to exclude from the protection count.  Qx is partial protection, not a stopper.
export function evaluateNtProtection (context: RuleEvalContext, partnerStoppers: Suit[],
    longSuit: Suit | null): NonNullable<CallEvidence['ntProtection']> {
  const excludedSuit = longSuit !== null && context.handFacts.lengths[longSuit] >= 5 ?
    longSuit : null;
  const holdings = SUITS.filter((suit) => suit !== excludedSuit).map((suit) => {
    const length = context.handFacts.lengths[suit];
    return { suit, length, ownStopper: hasBasicSuitStopper(context, suit),
      partnerStopper: partnerStoppers.includes(suit),
      partialQueen: length === 2 && getCardsForSuit(context.hand, suit).some((card) => card.rank === 'Q') };
  });
  const missing = holdings.filter((holding) => !holding.ownStopper && !holding.partnerStopper);
  const passed = missing.length <= 1 && missing.every((holding) =>
    holding.length >= 3 || holding.partialQueen);
  return { excludedSuit, holdings, passed };
}


/// orderMajorSuitCandidates orders the at-most-two major candidates by major-suit priority:
/// longer major first; equal four-card majors up the line; equal five-card-or-longer majors down
/// the line.
///
export function orderMajorSuitCandidates<T extends { suit: Suit; length: number }> (majors: T[]): T[] {
  if (majors.length < 2) {
    return majors;
  }
  const [first, second] = majors;
  if (first.length !== second.length) {
    return first.length > second.length ? majors : [second, first];
  }
  const wantedFirst = first.length === 4 ? 'H' : 'S';
  return first.suit === wantedFirst ? majors : [second, first];
}

/// The rule's auction context and declared calls fully determine public meaning; its
/// executable refinement or applicability only qualifies the private hand.
export function declaredCallsPublicMeaning (calls: Call[]): { calls: Call[] } {
  return { calls };
}
