import { useEffect, useLayoutEffect, useMemo, useRef, useState, type SubmitEvent, type ReactNode } from 'react';
import { evaluateUserCall, getApplicableCandidateCalls, getBiddingTurnStatus, getUnmodeledContinuationForce,
         getUnfulfilledForceAtAuctionEnd, normalizeCallInput,
         type BidEvalResult, type BiddingTurnStatus, type UnmodeledContinuationForce,
         type UnfulfilledAuctionForce } from '../models/biddingEvaluation';
import { getNextBiddingRuleStage, getNextSeat, getDirectInterference, getRecordedPracticeCorrection, isPracticeSequenceComplete, isLegalCall } from '../models/auction';
import { getHandFacts, SEATS, SUITS, type Board, type Hand, type Seat } from '../models/cards';
import type { RuleTestDeal, RuleTestDealBucketId } from '../models/test-deals-registry';
import { type BidStage, type BiddingSystem, type Call } from '../models/bidding-types';
import { DealCompass } from './DealCompass';
import { getBidExplanationLines, getRecordedCallExplanationLines, getRuleExplanationLines,
         getOutstandingForceGuidance } from '../models/explanations';

///
//// main entry BidPanel()
///

/// BidPanel evaluates the student's call for each seat.  In a selected practice lesson,
/// the preset call becomes the next physical auction call even when the student chose
/// another legal call, keeping the remaining exercise on its intended auction.
export interface BidPanelProps {
  board: Board;
  biddingSystem: BiddingSystem;
  onTelemetry: (lines: string[]) => void;
  telemetryLines: string[];
  testDeal?: RuleTestDeal;
  practiceDealIdentification?: PracticeDealIdentification;
  children?: ReactNode;
}

/// Identifies the practice selection that produced the current board.  Capture it when
/// loading the deal so later changes to the practice controls do not misidentify that board
/// in the explanation or Report.  The position and count refer to deals compatible with
/// the bidding agreements at selection time, not permanent IDs for individual deals.
export interface PracticeDealIdentification {
  bucketId: RuleTestDealBucketId; // ID of the selected practice bucket.
  bucketLabel: string; // Human-readable name of that bucket.
  dealNumber: number; // One-based position among the compatible deals in the bucket.
  dealCount: number; // Number of compatible deals when this deal was selected.
}

/// Each new request identifies an action that should reposition the explanation viewport.
/// The heading is derived from committed history; an input error identifies its own line.
type ExplanationScrollRequest =
  | { kind: 'heading' }
  | { kind: 'inputError'; lineIndex: number };

/// BidPanel is the main entry point and renders <BidPanel> elements.
///
export function BidPanel ({ board, biddingSystem, onTelemetry, telemetryLines, testDeal,
                           practiceDealIdentification, children }: BidPanelProps) {
  const [bidText, setBidText] = useState('');
  const [showAllHands, setShowAllHands] = useState(false);
  const bidInputRef = useRef<HTMLInputElement | null>(null);
  const helpDialogRef = useRef<HTMLDialogElement | null>(null);
  const [auction, setAuction] = useState<Call[]>([]);
  // Committed explanation history is append-only until the auction resets, so line indexes
  // remain stable as calls and input errors are added.
  const [explanationLines, setExplanationLines] = useState<string[]>(() =>
    getInitialExplanationLines(testDeal, practiceDealIdentification));
  // Issue a new request object for each action that should scroll, even when the target is
  // unchanged (for example, restarting an auction before entering its first call).
  const [scrollRequest, setScrollRequest] =
    useState<ExplanationScrollRequest>({ kind: 'heading' });
  // reportNotice just holds null or a message confirming what happened when the user clicked Report
  const [reportNotice, setReportNotice] = useState<{ text: string; version: number } | null>(null);
  // practiceComplete says the current practice deal's preset auction completed
  const practiceComplete = isPracticeSequenceComplete(auction, testDeal?.practiceAuction);
  // Rule feedback is independent of bridge legality and preset practice completion.
  // An unsupported turn still accepts legal calls; later turns may be supported again.
  const biddingTurnStatus = useMemo(() => getBiddingTurnStatus(board, auction, biddingSystem),
    [board, auction, biddingSystem]);
  // auctionComplete may be false when practiceComplete is true, and often is
  const auctionComplete = biddingTurnStatus.kind === 'auctionComplete';
  // For a completed bridge auction, identify any earlier publicly established forcing commitment
  // that the partnership failed to honor.  Used for instructional feedback, not to determine
  // auction legality.
  const unfulfilledAuctionForce = useMemo(() => auctionComplete ?
    getUnfulfilledForceAtAuctionEnd(board.dealer, auction, biddingSystem) : null,
    [board.dealer, auction, biddingSystem, auctionComplete]);
  const outstandingForce = useMemo(() => biddingTurnStatus.kind === 'auctionComplete' ||
    (biddingTurnStatus.kind === 'supported' && !practiceComplete) ? null :
    getUnmodeledContinuationForce(board.dealer, auction, biddingSystem),
    [board.dealer, auction, biddingSystem, biddingTurnStatus, practiceComplete]);
  // At an unjudged practice turn, show the preset continuation without implying its alternatives
  // have been evaluated.
  const practiceRecordedCall = testDeal?.practiceAuction[auction.length];
  const hasFollowingPracticeCall = testDeal !== undefined &&
    auction.length + 1 < testDeal.practiceAuction.length;
  const practiceStep = practiceRecordedCall === undefined ? null : {
    recordedCall: practiceRecordedCall,
    followingSeat: hasFollowingPracticeCall
      ? getNextSeat(board.dealer, [...auction, practiceRecordedCall]) : null,
    followingStage: hasFollowingPracticeCall
      ? getNextBiddingRuleStage(board.dealer, [...auction, practiceRecordedCall], biddingSystem) 
      : null,
  };
  // The next-turn note is informational.  It never blocks a legal auction continuation.
  const turnGuidance = getNextTurnGuidance(getNextSeat(board.dealer, auction),
    biddingTurnStatus, practiceComplete, outstandingForce, practiceStep, unfulfilledAuctionForce);
  const presentedExplanation = [...explanationLines, ...turnGuidance].map(labelExplanationRuleIds);
  const displayedExplanation = [...presentedExplanation,
    ...(reportNotice === null ? [] : ['', reportNotice.text])];
  // Scroll to the last reviewed call, not a preview of the next seat's turn.
  // Before the first call, keep the New Deal heading at the top.
  const reviewedHeadingIndex = explanationLines.findLastIndex((line) => 
                                                                line.startsWith('------------ '));
  // Start a fresh auction and explanation when the board, agreements, or loaded practice deal changes.
  useEffect(() => {
    setBidText('');
    setAuction([]);
    setExplanationLines(getInitialExplanationLines(testDeal, practiceDealIdentification));
    setScrollRequest({ kind: 'heading' });
    setReportNotice(null);
  }, [board, biddingSystem, testDeal, practiceDealIdentification]);
  // New deals and successful bids leave the next call ready for keyboard entry.
  useEffect(() => {
    if (!auctionComplete && !practiceComplete) bidInputRef.current?.focus();
  }, [board, auction, auctionComplete, practiceComplete]);
  // Handle Commit or Enter through the form's onSubmit event, not during component rendering.
  // Prevent the browser's default form submission from navigating away from the app.
  function handleSubmit (event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    setReportNotice(null);
    bidInputRef.current?.focus();
    if (auctionComplete || practiceComplete) {
      appendInputError('Bidding input is disabled. Select New Deal or Test Deal to continue.');
      onTelemetry(['Bidding input is disabled. Select New Deal or Test Deal.']);
      return;
    }
    // Process the submitted bid for the current seat in either New Deal or practice mode.
    commitUserCall();
  } // handleSubmit()
  // commitUserCall is chain called from handleSubmit which handles more UI oriented actions, while
  // this validates and evals the call and updates the auction.  Invalid or unavailable calls do not
  // advance the auction.  Evaluate a legal call against the current auction when guidance is
  // available.  In practice mode, if the auction still follows the preset sequence, use its next
  // legal call instead of a different student choice to preserve the lesson.  Advance just one turn
  // and explain both the student's choice and any substituted practice call.
  function commitUserCall (): void {
    const seat = getNextSeat(board.dealer, auction);
    const normalizedCall = normalizeCallInput(bidText);
    if (normalizedCall === null) {
      reportInvalidInput(seat, getNextBiddingRuleStage(board.dealer, auction, biddingSystem));
      return;
    }
    // A preset practice substitution must never bypass legality of the student's actual call.
    if (! isLegalCall(normalizedCall, auction)) {
      const message = `${normalizedCall} is not available in this auction, check that level ` +
                      `and suit are higher than previous suit call.`;
      appendInputError(message);
      onTelemetry([message]);
      return;
    }
    // Determine whether a preset practice call should replace the student's legal choice.
    // Evaluate the student's choice using the auction before adding either call.
    const recordedCall = getRecordedPracticeCorrection(auction, normalizedCall, 
                                                       testDeal?.practiceAuction);
    const result = biddingTurnStatus.kind === 'noModeledStage' ? null :
      evaluateUserCall(normalizedCall, board, auction, biddingSystem);
    const enteredAuction: Call[] = [...auction, recordedCall ?? normalizedCall];
    setAuction(enteredAuction); // auction state variable updates on next render, not immediately
    setBidText('');
    const notes = getPracticeGuidanceLines(board.dealer, auction, enteredAuction, testDeal);
    const recordedResult = result !== null && recordedCall !== null ?
      evaluateUserCall(recordedCall, board, auction, biddingSystem) : null;
    finishBidEntry(seat, normalizedCall, biddingTurnStatus, result, notes,
      recordedCall === null ? null : { call: recordedCall, result: recordedResult });
  } // commitUserCall()
  // finishBidEntry is chain called from commitUserCall which updates the model while this finalizes
  // and explains a judged or unjudged legal call.  Both explanations use the same auction update
  // above.  An unjudged Pass is neither a rule failure nor a recommendation to Pass.
  function finishBidEntry (seat: Seat, call: Call, status: BiddingTurnStatus,
                           result: BidEvalResult | null, practiceNotes: string[],
                           correction: { call: Call; result: BidEvalResult | null } | null): void {
    const stage = status.kind === 'supported' || status.kind === 'scopeBoundary' ||
      status.kind === 'noApplicableRule' ? status.stage : null;
    const handFacts = getHandFacts(board.deal[seat]);
    const title = `------------ ${getSeatLabel(seat)} ${call} — ${getStageLabel(stage)} ------------`;
    // The next-seat preview already occupies this position in the visible transcript.
    // Commit its exact lines before recording the call, so they never jump between seats.
    const explanation = getBidExplanationLines({
      title, call, status, result, handFacts, auctionLength: auction.length,
      previewLines: turnGuidance, seatLabel: getSeatLabel(seat),
      recordedUnjudged: correction === null && testDeal !== undefined,
    });
    if (status.kind === 'supported' && result !== null) {
      const intervention = getDirectInterference(board.dealer, auction);
      if (stage === 'responding' && intervention !== 'none' &&
          getApplicableCandidateCalls(result).length === 0) {
        explanation.push(intervention === 'suitOvercall'
          ? 'No response meets the selected requirements after this natural suit overcall.  ' +
            'Pass is available, but the app does not automatically infer Pass as the best action.'
          : 'Responder treatments after this intervention may be incomplete.  Pass is available, ' +
            'but no recommendation is established from the empty candidate list.');
      }
    }
    if (correction !== null) {
      explanation.push('', `Practice continuation: You entered ${call}, but ` +
        `this exercise records ${correction.call}.  The auction uses ${correction.call} so ` +
        'you can continue the lesson.  The recorded call is not necessarily the only sound bid.');
      explanation.push(...getRecordedCallExplanationLines(result, correction.result,
        status, handFacts, auction.length));
    }
    if (practiceNotes.length > 0) explanation.push('', ...practiceNotes);
    // A deal description may reveal its intended decision. Treat it as a lesson
    // takeaway, shown only after the student enters the final recorded call.
    if (testDeal !== undefined && isPracticeSequenceComplete(
          [...auction, correction?.call ?? call], testDeal.practiceAuction)) {
      explanation.push('', `Exercise takeaway: ${testDeal.description}`);
    }
    // Pre-call guidance was already visible after the prior lines. Keep its
    // exact prefix, including its leading blank, as the committed history.
    setExplanationLines((current) => [...current,
      ...(explanation[0] === '' ? explanation : ['', ...explanation])]);
    setScrollRequest({ kind: 'heading' });
    onTelemetry(result === null ? [`Recorded unjudged ${getSeatLabel(seat)} ${call}.`] :
      [`Evaluating ${title}.`, ...result.telemetryLines]);
  } //finishBidEntry()
  //
  function reportInvalidInput (seat: Seat, stage: BidStage | null): void {
    const message = `Invalid ${getSeatLabel(seat)} ${getStageLabel(stage)} input: "${bidText}".`;
    appendInputError(message);
    onTelemetry([message]);
  }
  // Each rejected submission appends exactly one message after a blank separator, without
  // advancing the auction.  Its index is relative to committed history, not the next-turn
  // guidance or Report notice that may follow that history in the displayed text.
  function appendInputError (message: string): void {
    setExplanationLines((current) => [...current, '', message]);
    setScrollRequest({ kind: 'inputError', lineIndex: explanationLines.length + 1 });
  }
  // reportState is the click event handler for the Report button
  function reportState (includeTelemetry: boolean): void {
    // The confirmation belongs to the visible panel, not the copied report.
    const report = buildReportText(board, auction, presentedExplanation,
      biddingSystem, testDeal, practiceDealIdentification,
      includeTelemetry ? telemetryLines : null);
    if (navigator.clipboard === undefined) {
      showReportNotice('Clipboard unavailable.');
      return;
    }
    navigator.clipboard.writeText(report)
      .then(() => showReportNotice('Report copied to clipboard.'))
      .catch(() => showReportNotice('Could not copy report. Check clipboard permissions.'));
  } // reportState()
  // showReportNotice only used in reportState wraps the useState setter call for text arg
  function showReportNotice (text: string): void {
    setReportNotice((prior) => ({ text, version: (prior?.version ?? 0) + 1 }));
  }
  // more state for BidPanel
  const inputDisabled = auctionComplete || practiceComplete;
  const activeSeat = inputDisabled ? null : getNextSeat(board.dealer, auction);
  const nextBidLabel = practiceComplete ? 'Practice sequence complete' :
    getNextBidLabel(board.dealer, auction, auctionComplete);
  const auctionRows = buildAuctionRows(auction, board.dealer);
  // render ...
  return (
    <section className="bidPanel" aria-label="Bid evaluation">
      <section className="trainerWorkspace">
        <section className="trainerLeftColumn">
          {children}
          <DealCompass deal={board.deal} activeSeat={activeSeat} showAllHands={showAllHands}>
            <label className="handDisplaySetting">
              <span>Show hands</span>
              <select value={showAllHands ? 'all' : 'bidding'}
                onChange={(event) => setShowAllHands(event.target.value === 'all')}>
                <option value="bidding">Bidding hand only</option>
                <option value="all">All hands always</option>
              </select>
            </label>
          </DealCompass>
          <form className="bidForm" onSubmit={handleSubmit}>
            <label className="bidLabel" htmlFor="bidInput">{nextBidLabel}</label>
            <input
              ref={bidInputRef}
              autoFocus
              id="bidInput"
              className="bidInput"
              value={bidText}
              onChange={(event) => setBidText(event.target.value)}
              placeholder="1H, 1NT, Pass"
              disabled={inputDisabled}
            />
            <button className="bidButton" type="submit" disabled={inputDisabled}>Commit</button>
            <button className="bidButton" type="button"
              onClick={() => helpDialogRef.current?.showModal()}>Help</button>
            <button className="bidButton" type="button"
              title="Copy deal and explanations; Command-click to include telemetry"
              onClick={(event) => reportState(event.metaKey)}>Report</button>
          </form>
          <dialog ref={helpDialogRef} className="helpDialog" aria-labelledby="helpDialogTitle"
            onClose={() => {
              if (!inputDisabled) bidInputRef.current?.focus();
            }}>
            <div className="helpDialogHeader">
              <h2 id="helpDialogTitle">BiddyBop Help</h2>
              <button className="bidButton" type="button"
                onClick={() => helpDialogRef.current?.close()}>Close</button>
            </div>
            {getHelpText()}
          </dialog>
        </section>
        <section className="trainerRightColumn">
          <AuctionGrid rows={auctionRows} />
          <ExplanationPanel lines={displayedExplanation}
            focusHeadingIndex={Math.max(0, reviewedHeadingIndex)}
            scrollRequest={scrollRequest} reportNotice={reportNotice} />
        </section>
      </section>
    </section>
  );
} //BidPanel()

///
//// BidPanel() helpers
///

/// getInitialExplanationLines starts each deal with an empty transcript.  Preset practice calls
/// and their coaching notes become visible only after the student enters that physical turn.
///
function getInitialExplanationLines (testDeal?: RuleTestDeal,
                                     identification?: PracticeDealIdentification): string[] {
  if (testDeal === undefined) return ['============== New Deal =============='];
  return [
    '============== New Practice Deal ==============',
    ...(identification === undefined ? [] : [
      `Practice selection: ${formatPracticeSelection(identification)}`,
    ]),
  ];
}

/// getPracticeGuidanceLines returns deal-specific guidance for newly committed preset practice
/// calls, including calls substituted for the student's choices.  Assume the committed auction
/// follows the preset practice sequence, that is, current includes the preset call even if user
/// input another call.
///
function getPracticeGuidanceLines (dealer: Seat, previous: Call[], current: Call[],
                                   testDeal?: RuleTestDeal): string[] {
  if (testDeal?.practiceGuidance === undefined || testDeal.practiceGuidance.length === 0) {
    return [];
  }
  const notes: string[] = [];
  for (let index = previous.length; index < current.length; index += 1) {
    const seat = SEATS[(SEATS.indexOf(dealer) + index) % SEATS.length];
    const call = current[index];
    if (seat === undefined || call === undefined) {
      continue;
    }
    for (const note of testDeal.practiceGuidance) {
      if (note.auctionIndex === index && note.seat === seat && note.text !== '') {
        notes.push(`Practice guidance — ${getSeatLabel(seat)} ${call}: ${note.text}`);
      }
    }
  }
  return notes;
} // getPracticeGuidanceLines()

/// labelExplanationRuleIds labels rule ID references in the line, used when updating the
/// explanation panel and emitting the Report.  Rule IDs contain a hyphen; leave other bracketed
/// text unchanged.
///
function labelExplanationRuleIds(line: string): string {
  // match literal square bracket (\[), then group everything matched ('('), then match a letter,
  // then any number of letters/slashes/hyphens/underscores/periods, then a literal hyphen, then any
  // number of those same previous chars, all that in group #1 (')'), and replace everything matched
  // (g) insensitively (i), with RuleID: $1, where $1 is the value of the group match #1.
  return line.replace(/\[([a-z][a-z0-9/._-]*-[a-z0-9/._-]*)\]/gi, '[RuleID: $1]');
}

/// getNextBidLabel returns the next seat that should bid given the auction state.
///
function getNextBidLabel (dealer: Seat, auction: Call[], auctionComplete: boolean): string {
  if (auctionComplete) {
    return 'Auction complete';
  }
  return `${getSeatLabel(getNextSeat(dealer, auction))}:`;
}

function getSeatLabel (seat: Seat): string {
  switch (seat) {
    case 'N':
      return 'North';
    case 'E':
      return 'East';
    case 'S':
      return 'South';
    case 'W':
      return 'West';
  }
}

/// getHelpText returns help string for Help button dialog.
///
function getHelpText (): ReactNode {
  return (
    <> {/* react fragment to bundle <p> elts, using <div> might have styling/reaction issues */}
      <p>
        BiddyBop is a contract bridge bidding practice app.  You can practice with
        random deals or prepared practice auctions, choose calls for all four seats,
        and learn why bids do or do not fit the hand, auction, and partnership
        agreements.  The app teaches common decisions it can explain reliably and
        explains when a decision calls for more judgment and experience.
      </p>
      <p>
        BiddyBop blends SAYC-based treatments with selected modern treatments
        (such as splinters and invitational 2NT responses to minor openings)
        and a few teaching simplifications.  It is neither strict SAYC nor a
        complete 2/1 system.
      </p>
      <p>
        Use <strong>Bidding System</strong> to select your partnership agreements.  These
        agreements apply to all four seats and affect which practice deals
        are available.
      </p>
      <p>
        Choose <strong>New Deal</strong> for a random deal or choose a practice
        topic and click <strong>Test Deal</strong> for a prepared auction exercise.
      </p>
      <p>
        Enter each call, including Pass, for all four seats to get more practice
        and feedback.  Type your call (such as 1H, 1NT, Double, or Pass) and click
        <strong> Commit</strong> or press Enter.  Decide using only the current
        bidder's hand, the auction, and the selected agreements—even if you expose
        all hands for all bidding.  Read the explanations to see which calls fit,
        why they qualify, and which alternatives the app recognizes or prefers.
      </p>
      <p>
        BiddyBop enables practicing many reliable, common bidding rules and
        guidelines.  The app does not always represent the best bid in every hand
        and auction situation as bidding advances around the table or as more
        nuanced judgment, experience, and hand features are required to bid.
      </p>
      <p>
        Some bidding decisions depend on relatively well-defined partnership
        agreements, while others depend heavily on judgment.  For the latter,
        BiddyBop uses selected strength, suit-quality, and distribution requirements
        that it can evaluate consistently.  Experienced players may reasonably
        make different choices, particularly in competitive auctions.  More than one bid may be 
        reasonable.  If no bid qualifies, that does not mean you should Pass.
      </p>
      <p>
        <strong>New Deal</strong> generates a new deal with North as dealer.  
        <strong>North Opens</strong> ensures North has a hand that qualifies for an opening.  The
        <strong> Show hands</strong> selector lets you see only the hand currently
        bidding or all four hands.
      </p>
      <p>
        <strong>Test Deal</strong> follows a preset teaching auction.  If you enter
        a different legal call, the app explains your choice but uses the preset
        call to continue the lesson.  The preset call is not necessarily the only
        reasonable choice.  An exercise ends at its intended final call, which may
        be before the bridge auction ends.
      </p>
      <p>
        Each click of <strong>Test Deal</strong> selects the next compatible
        exercise in the selected topic, cycling back to the first after the last.  
        You can select New Deal or Test Deal at any time.
      </p>
      <p>
        <strong>FEEDBACK:</strong> To report bidding feedback that seems incomplete
        or incorrect, click <strong>Report</strong> to copy the deal, auction,
        selected agreements, and explanations.  Email bill_chiles@hotmail.com with
        your comments and paste the copied report into your message.
      </p>
    </>
  );
} getHelpText()

///
//// Building the Report text
///

/// buildReportText builds the report text for copying to the clipboard, including the deal, bidding
/// agreements, auction, any practice deal identification, and explanations.  Include telemetry when
/// requested.
///
function buildReportText (board: Board, auction: Call[], explanationLines: string[],
                          biddingSystem: BiddingSystem, testDeal: RuleTestDeal | undefined,
                          identification: PracticeDealIdentification | undefined,
                          telemetryLines: string[] | null): string {
  const stage = getNextBiddingRuleStage(board.dealer, auction, biddingSystem);
  return [
    'Bridge Bidding Trainer — Report',
    `Mode: ${testDeal === undefined ? 'New Deal' : 'Practice Deal'}`,
    ...(testDeal === undefined ? [] : [
      `Practice deal: ${testDeal.description}`,
      ...(identification === undefined ? [] : [
        `Practice selection: ${formatPracticeSelection(identification)}`,
        `To replay: Select ${identification.bucketLabel} [${identification.bucketId}] and click ` +
        `Test Deal ${identification.dealNumber} times (${identification.dealNumber} of ` +
        `${identification.dealCount}), using the same bidding agreements.`,
      ]),
      `Recorded practice auction: ${testDeal.practiceAuction.join(' ')}`,
    ]),
    `Bidding agreements: ${JSON.stringify(biddingSystem)}`,
    `Dealer: ${board.dealer}`,
    `North: ${formatHand(board.deal.N)}`,
    `East: ${formatHand(board.deal.E)}`,
    `South: ${formatHand(board.deal.S)}`,
    `West: ${formatHand(board.deal.W)}`,
    `Auction: ${auction.length === 0 ? '(empty)' : auction.join(' ')}`,
    `Next seat: ${getSeatLabel(getNextSeat(board.dealer, auction))}`,
    `Stage: ${stage}`,
    '',
    'Explanation:',
    ...explanationLines,
    '',
    ...(telemetryLines === null ? [] : [
      'Telemetry (latest retained lines):',
      ...telemetryLines,
    ]),
  ].join('\n');
} //buildReportText()

/// formatPracticeSelection makes a header for the practice selection used in the explanation paenl
/// and Report.
///
function formatPracticeSelection (identification: PracticeDealIdentification): string {
  return `${identification.bucketLabel} [${identification.bucketId}], ` +
    `deal ${identification.dealNumber} of ${identification.dealCount}`;
}

/// formatHand iterates suits by rank, gathers all the ranks of each suit, and lists the ranks
/// separated by commas, then separates each sit by semicolon.  Yes the elegant functional style is
/// O(N^2), but we're talking 4x13 magnitude (not counting joins).
///
function formatHand (hand: Hand): string {
  return SUITS.map((suit) => {
    const ranks = hand.cards.filter((card) => card.suit === suit).map((card) => card.rank);
    return `${suit}: ${ranks.length === 0 ? '-' : ranks.join(',')}`;
  }).join('; ');
}

///
//// Next Turn Guidance
///

/// getNextTurnGuidance shows useful scope guidance before the user enters the next call, including
/// any limitations in bidding guidance, outstanding forcing obligations, or auction or practice
/// sequence completion.  Do not reveal recommended bids before the user enters a call.
///
function getNextTurnGuidance (seat: Seat, status: BiddingTurnStatus, practiceComplete: boolean,
                              outstandingForce: UnmodeledContinuationForce | null,
                              practiceStep: {recordedCall: Call; followingSeat: Seat | null;
                                             followingStage: BidStage | null } | null,
                              unfulfilledAuctionForce: UnfulfilledAuctionForce | null): string[] {
  const lines: string[] = [];
  if (practiceComplete) {
    // Announce the end of the practice exercise, possibly distinguishing it from auction complete.
    lines.push('', status.kind === 'auctionComplete'
      ? 'Practice sequence complete. The bridge auction is also complete. ' +
        'Select New Deal or Test Deal to continue.'
      : 'Practice sequence complete. This is not necessarily the end of the ' +
        'real bridge auction. Select New Deal or Test Deal to continue.');
  } else {
    if (practiceStep !== null && status.kind !== 'supported' && status.kind !== 'auctionComplete') {
      // Some practice auctions include intermediate calls for which we have no applicable bidding
      // guidance (for example, pass).  Reveal the preset call at these turns so the student can
      // continue the exercise.
      const next = practiceStep.followingSeat === null
        ? 'finish this practice exercise'
        : `continue to ${getSeatLabel(practiceStep.followingSeat)}'s ` +
          (practiceStep.followingStage === null ? 'next call' :
            getStageLabel(practiceStep.followingStage));
      lines.push('', `------------ ${getSeatLabel(seat)} to call — practice continuation ------------`,
        `The recorded ${practiceStep.recordedCall} keeps this exercise on its intended ` +
        'auction path. The app does not evaluate alternative choices at this turn.',
        `Enter ${practiceStep.recordedCall} to ${next}. If you enter a different legal ` +
        `call, the lesson will still continue with ${practiceStep.recordedCall}.`);
      if (status.kind === 'scopeBoundary') {
        // If a rule explicitly identifies why this call is beyond our bidding guidance, include
        // that rule's explanation.
        lines.push('Why this turn is not evaluated:');
        lines.push(...getRuleExplanationLines(status.rule));
      }
    } else {
      // Provide guidance based on auction completion and app's ability to evaluate the next
      // bidder's call.
      switch (status.kind) {
      case 'auctionComplete':
        lines.push('', 'Bridge auction complete. Select New Deal or Test Deal to continue.');
        break;
      case 'scopeBoundary':
        // Explain why this particular bidding decision requires more judgment than the app can
        // reliably provide.
        lines.push('', `------------ ${getSeatLabel(seat)} to call — ` +
          `${getStageLabel(status.stage)} ------------`,
          `The app cannot reliably evaluate ${getSeatLabel(seat)}'s decision in ` +
          'this auction. The following explanation describes why:');
        lines.push(...getRuleExplanationLines(status.rule));
        lines.push('This does not recommend Pass or any other particular call.');
        break;
      case 'noApplicableRule':
        // Distinguish having no qualifying bid for this hand from having no bidding treatments for
        // this auction context.
        lines.push('', `------------ ${getSeatLabel(seat)} to call — ` +
          `${getStageLabel(status.stage)} ------------`,
          status.hasAuctionTreatment
            ? 'The app has no bidding rule that identifies an appropriate call for your hand. ' +
              'This is a limitation of the bidding guidance, not an indication that you should Pass.'
            : 'The app does not teach bids in this auction context. You may enter any legal ' +
              'call. The absence of an applicable rule does not mean you should Pass, ' +
              'but it also does not mean Pass is wrong.');
        break;
      case 'noModeledStage':
        // bidding turn is outside app's supported stages, but later turns may still have
        // applicable bidding rules.
        lines.push('', `------------ ${getSeatLabel(seat)} to call — no bidding guidance for this turn ------------`,
          `The app does not evaluate ${getSeatLabel(seat)}'s call at this point. ` +
          'Later turns may have bidding guidance.');
        break;
      case 'supported':
        break; // Withhold bidding guidance until the student enters a call.
      }
    }
  }
  if (unfulfilledAuctionForce?.kind === 'gameForce') {
    // Explain an unfulfilled game-forcing commitment at auction completion, allowing for judgment
    // when the opponents intervened.
    lines.push(unfulfilledAuctionForce.interveningCompetition
      ? 'An earlier game-forcing bid established a partnership commitment before ' +
        'the opponents competed. The auction ended in an undoubled partscore ' +
        'without our side bidding game. Whether to bid, Double, or Pass after ' +
        'interference requires further judgment; review how the partnership ' +
        'should handle its earlier game force.'
      : 'The auction has ended below game even though a game-forcing bid ' +
        'committed the partnership to reach game. The final Passes ended the ' +
        'auction legally but did not honor that bidding agreement.');
  } else if (unfulfilledAuctionForce?.kind === 'oneRoundForce') {
    // Explain that partner Passed a forcing bid, legally ending the auction but failing to honor
    // the forcing agreement.
    lines.push('An earlier forcing bid required partner to act for one round, ' +
      'but partner Passed and the auction ended. The Pass was legal, but it ' +
      'did not fulfill the partnership\'s one-round forcing agreement.');
  }
  // Explain any remaining forcing obligation when bidding guidance is unavailable or the practice
  // exercise ends, identifying which partnership is obligated to continue bidding.
  if (outstandingForce !== null) {
    lines.push(...getOutstandingForceGuidance(outstandingForce, seat));
  }
  return lines;
}

/// getStageLabel returns the user-facing name of the BidStage element.  This is a bit silly, and
/// there's no reason BidStage elements can't just be the right string tokens.  Long ago I should
/// have caught this, but now the BidStage tokens are used in many hundreds of rules and would take
/// a lot of work to clean up. 
///
function getStageLabel (stage: BidStage | null): string {
  switch (stage) {
    case null:
      return 'no bidding guidance';
    case 'opening':
      return 'opening';
    case 'responding':
      return 'response';
    case 'openerRebid':
      return 'opener rebid';
    case 'responderRebid':
      return 'responder rebid';
    case 'overcalling':
      return 'overcall';
    case 'balancing':
      return 'fourth-seat balance';
    case 'overcallerRebid':
      return 'overcaller rebid';
    case 'advancing':
      return 'advance';
    case 'sandwichOvercalling':
      return 'sandwich overcall';
    case 'sandwichAdvancing':
      return 'sandwich advance';
    case 'sandwichOvercallerRebid':
      return 'sandwich overcaller rebid';
  }
}

///
//// Auction Grid Layout
///

/// AuctionRow is used for laying out the auction in the GUI.
interface AuctionRow {
  N?: Call;
  E?: Call;
  S?: Call;
  W?: Call;
}

function AuctionGrid ({ rows }: { rows: AuctionRow[] }) {
  return (
    <section className="auctionPanel" aria-label="Auction">
      <h3>Auction</h3>
      <table className="auctionGrid">
        <thead>
          <tr>
            <th>N</th>
            <th>E</th>
            <th>S</th>
            <th>W</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              <td>{row.N ?? ''}</td>
              <td>{row.E ?? ''}</td>
              <td>{row.S ?? ''}</td>
              <td>{row.W ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function buildAuctionRows (auction: Call[], dealer: Seat): AuctionRow[] {
  const dealerIndex = SEATS.indexOf(dealer);
  const rows: AuctionRow[] = [];
  // Treat rows as row-major-order layout of a matrix with aboslute indexes calculations
  // and accounting for dealer offset in the first row
  for (let index = 0; index < auction.length; index += 1) {
    const absoluteSlot = dealerIndex + index;
    const rowIndex = Math.floor(absoluteSlot / SEATS.length); // compute row from absolute index
    const seat = SEATS[absoluteSlot % SEATS.length]; // compute offset into row
    const call = auction[index];
    if (seat === undefined || call === undefined) {
      continue;
    }
    const row = rows[rowIndex] ?? {};
    row[seat] = call;
    rows[rowIndex] = row;
  }
  // If there are no bids in the auction, store one empty AuctionRow for nicer display.
  if (rows.length === 0) {
    rows.push({});
  }
  return rows;
}

///
//// Explanation Panel
///

/// ExplanationPanel displays the current deal's explanation history, any guidance for the next
/// bid, and temporary Report notices in a single scrollable text area.  BidPanel requests that
/// a new deal or reviewed call's heading be positioned at the top of the viewport, or that a
/// newly appended input error be brought into view.  Report notices also scroll into view,
/// but neither errors nor notices move the viewport if already fully visible.
/// Otherwise preserve the student's scroll position, including when text changes without a
/// new scroll request.  Each logical line is a child element, so indexes into the displayed
/// text directly identify the DOM elements to scroll to.
///
function ExplanationPanel ({ lines, focusHeadingIndex, scrollRequest, reportNotice } :
                           {lines: string[]; focusHeadingIndex: number;
                            scrollRequest: ExplanationScrollRequest;
                            reportNotice: { text: string; version: number } | null;}) {
  const explanationRef = useRef<HTMLPreElement | null>(null);
  // Apply each request once, even if later text changes cause the layout effect to run again.
  const lastScrollRequestRef = useRef<ExplanationScrollRequest | null>(null);
  // Indicate whether the student can scroll farther in either direction.
  const [scrollPosition, setScrollPosition] = useState({ above: false, below: false });
  // BidPanel creates a new lines array on each render.  Use its string contents as an effect
  // dependency for the useLayoutEffect to avoid recalculating scrolling when the displayed text has
  // not actually changed.
  const text = lines.join('\n');
  // useLayoutEffect runs after React updates the DOM but before the browser paints, so we
  // can measure the rendered text and adjust scrolling without a visible jump.
  useLayoutEffect(() => {
    const element = explanationRef.current;
    if (element === null) return;
    // The initial deal heading is always present, and BidPanel supplies valid line indexes.
    const heading = element.children.item(focusHeadingIndex) as HTMLElement;
    const lastLine = element.lastElementChild as HTMLElement;
    const headingTop = heading.offsetTop;
    const oldScrollTop = element.scrollTop;
    // Add enough space after the text to allow the reviewed heading to reach the viewport top,
    // even when the entire transcript is shorter than the viewport.  Measure the actual last
    // line rather than scrollHeight, which is at least the viewport height.
    element.style.paddingBottom = '0px';
    const contentBottom = lastLine.offsetTop + lastLine.offsetHeight;
    element.style.paddingBottom = Math.max(0,
      headingTop + element.clientHeight - contentBottom) + 'px';
    // Restore the previous position after changing the padding, unless a new request asks
    // us to align a heading.  Input errors need only be brought into the visible area.
    const newRequest = scrollRequest !== lastScrollRequestRef.current;
    element.scrollTop = newRequest && scrollRequest.kind === 'heading' ? headingTop : oldScrollTop;
    if (newRequest && scrollRequest.kind === 'inputError') {
      ensureExplanationLineVisible(element, element.children.item(scrollRequest.lineIndex) as HTMLElement);
    }
    lastScrollRequestRef.current = scrollRequest;
    setScrollPosition(measureExplanationScroll(element));
  }, [text, focusHeadingIndex, scrollRequest]);
  // A Report notice is always the final displayed line.  Each clipboard result creates a new
  // notice object, so repeated clicks reveal the notice again if the student has scrolled away.
  // When both effects run, this one runs after the normal heading or input-error scrolling.
  useLayoutEffect(() => {
    if (reportNotice === null) return;
    const element = explanationRef.current;
    if (element === null) return;
    ensureExplanationLineVisible(element, element.lastElementChild as HTMLElement);
    setScrollPosition(measureExplanationScroll(element));
  }, [reportNotice]);
  // Resizing the viewport can change how much text is visible without changing the text or
  // producing a scroll event.  Observe the text area for the lifetime of this component and update
  // the scroll indicators when its size changes.
  useEffect(() => {
    const element = explanationRef.current;
    if (element === null) return;
    const observer = new ResizeObserver(() => {
      setScrollPosition(measureExplanationScroll(element));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  // Render one child element per logical line, preserving the correspondence between the caller's
  // heading index and the DOM child index.  Keep blank lines visible and update the scroll
  // indicators during manual scrolling.
  return (
    <section className="resultSummary" aria-label="Explanation and app output">
      <div className="explanationHeader">
        <h3>Explanation</h3>
        <span className="explanationScrollCue" aria-live="polite">
          {scrollPosition.above ? '↑ Earlier text above' : ''}
          {scrollPosition.above && scrollPosition.below ? ' · ' : ''}
          {scrollPosition.below ? '↓ More below' : ''}
        </span>
      </div>
      <pre ref={explanationRef} className="explanationText"
        onScroll={(event) => setScrollPosition(measureExplanationScroll(event.currentTarget))}>
        {lines.map((line, index) => (
          <span className="explanationLine" key={index}>{line === '' ? '\u00a0' : line}</span>
        ))}
      </pre>
    </section>
  );
}

/// ensureExplanationLineVisible scrolls only the explanation viewport, and only enough to show the
/// requested line.  The positioned text area is the offset parent of each line, so offsets and
/// scrollTop use the same coordinates.  If a wrapped line is taller than the viewport, show its
/// start.
///
function ensureExplanationLineVisible (element: HTMLPreElement, line: HTMLElement): void {
  const lineTop = line.offsetTop;
  const lineBottom = lineTop + line.offsetHeight;
  const viewTop = element.scrollTop;
  const viewBottom = viewTop + element.clientHeight;
  if (lineTop < viewTop || line.offsetHeight > element.clientHeight) {
    element.scrollTop = lineTop;
  } else if (lineBottom > viewBottom) {
    element.scrollTop = lineBottom - element.clientHeight;
  }
}

/// measureExplanationScroll returns whether there is scrollable space above or below the viewport,
/// including padding.
///
function measureExplanationScroll (element: HTMLPreElement): { above: boolean; below: boolean } {
  return {
    above: element.scrollTop > 1,
    below: element.scrollTop + element.clientHeight < element.scrollHeight - 1,
  };
}
