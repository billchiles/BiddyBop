# BiddyBop — Architecture and code-reading guide

This is an orientation for reading the implementation top down, not another bidding specification.

## 1. The project in a nutshell

BiddyBop is a browser-only React/TypeScript application built with Vite. It is a deterministic bidding trainer, not a bridge-playing engine or a system that chooses a single best bid. The student makes calls for all four seats. The model determines which calls fit the acting hand, auction and partnership agreements, and supplies the evidence needed to explain them. Multiple calls may qualify.

The central architectural division is **React owns the session; the model evaluates a snapshot of the bidding situation**. The model does not advance the live auction or update React state. It is also directly callable from the command-line regression tests, without a browser.

## 2. Block architecture

```text
main.tsx
  |
  v
App.tsx  --------------------> cards.ts / test-deals-registry.ts
  | owns board, settings,       random and prepared boards
  | practice selection, telemetry
  v
BidPanel.tsx ----------------> DealCompass.tsx -> HandView.tsx
  | owns Call[] auction,         hand and active-seat display
  | input, feedback history
  |
  +--------------------------> auction.ts
  |                             legality, seats, stage routing
  v
biddingEvaluation.ts --------> bidding-types.ts (shared contracts)
  | evaluation pipeline
  +----> stage rule arrays (*-rules.ts)
  |         |
  |         +----> family-specific *-functions.ts
  |                   |
  |                   +----> common-rule-helpers.ts, cards.ts, auction.ts
  |
  | BidEvalResult / CandidateCallMatch / CallEvidence
  v
explanations.ts
  | student-facing text and guidance
  v
BidPanel -> explanation history, auction display, next active seat

*-test-deals.ts -> test-deals-registry.ts -> UI practice selection
                                        -> tests/rule-tests.ts
                                           tests/stats.ts
                                           (same production evaluator)
```

This is a conceptual data/control-flow diagram, not a literal import graph. `BiddingSystemControls.tsx` edits the agreement object owned by `App`; `BidPanel` also calls the evaluator independently to determine next-turn feedback status.

### Three model concepts to understand early

| Concept | Where defined | What it represents |
|---|---|---|
| `Board`, `Hand`, `HandFacts` | `cards.ts` | Dealer, four hands, cards and derived strength/distribution facts. |
| `Call`, `BidStage`, `BiddingSystem`, `AuctionEvalContext` | `bidding-types.ts` | Physical call history, modeled bidding roles, agreements and information public to the table. |
| `RuleEvalContext`, `BidRule`, `CallEvidence` | `bidding-types.ts` | Public context plus only the acting hand; rule declarations; recorded facts for feedback. |
| `CurrentContextEvalResult`, `RuleEvalResult`, `CandidateCallMatch`, `BidEvalResult` | `biddingEvaluation.ts` | Rule and candidate outcomes, including failures, evidence, telemetry and matches for the student's call. |

The auction is a `Call[]`, including Passes, Doubles and Redoubles. Dealer and call index establish the seat. The *stage* is the particular bidding role the app recognizes at that point in the auction; it is not simply the number of calls made. Keeping the physical auction separate from the modeled stage is fundamental.

## 3. The main evaluation pipeline

Read the comment and body of `evaluateCurrentContextRules()` in `src/models/biddingEvaluation.ts` before diving into the individual bidding rules. It is the best central description of the engine.

1. `makeRuleEvalContext()` uses `makeAuctionPublicContext()` to derive the seat and stage, then obtains the acting hand and `getHandFacts()`.
2. `getActiveAgreementRules()` obtains the rule collection with `getRulesForStage()` and filters it by the selected agreements.
3. `evaluateRules()` uses `auctionContextRuleMatches()` to filter rules by auction conditions, then calls `evaluateRule()` for each survivor.
4. `getRuleCalls()` removes unavailable or contextually inappropriate calls and runs an optional `callRefinement` to select among the remaining declared calls.
5. `evaluateCandidateCall()` tests each candidate's `appliesWhen`, either a declarative `HandConstraint` (handled by `evaluateHandConstraint()`) or executable domain logic. It preserves evidence for failed as well as successful checks; a rule's optional `callEvidenceBuilder` adds observations without deciding qualification.
6. Back in `evaluateCurrentContextRules()`, the cross-rule suppressors reconcile overlapping treatments, such as convenient minors, Stayman versus transfers, fallback Pass/NT and scope boundaries. Rules are sorted by explicit `priority.rank`, not by an implicit preference arising from declaration order.
7. `evaluateUserCall()` identifies the qualifying rules that match the submitted call and returns the complete `BidEvalResult` for explanation.

Rules declaring `fallbackPass` allow a qualifying non-Pass candidate (`Call`), or also an applicable scope boundary (`CallOrScopeBoundary`), to suppress a qualifying Pass. Intentional Pass rules omit the property. The shared suppressor runs after specialized call selection but before concrete calls supersede scope boundaries. Specialized NT response fallback suppression remains separate.

A `BidRule` is therefore more than a hand predicate: its auction context, agreements, candidate calls, refiners, qualification, public categories and explanation guidance serve different purposes. Start with `open-1nt-balanced-15-17` in `opening-rules.ts` for a simple declaration, then `open-five-card-major` for a refiner example. Follow its `refineOneLevelSuitOpening` into `opening-functions.ts`.

**Do not conflate legality with qualification.** `auction.ts` determines whether a call is mechanically available. `getBiddingTurnStatus()` distinguishes a completed auction, a supported turn, a scope boundary, a modeled stage without an applicable rule, and an unmodeled stage. A scope boundary recommends no concrete call; it does not end the physical auction. A legal call can advance an auction even when the app cannot endorse it.

### Public meanings versus private qualification

`getCallPublicMeaning()` is a parallel, public-only interpretation path. It uses the auction prefix, agreement and rule declarations (`callCategory`, and where necessary `deriveCallPublicMeaning`), not the previous bidder's hidden cards, private qualifications or suppressions. Its result can be known, unknown or ambiguous.

`getOutstandingForce()` and `getUnfulfilledForceAtAuctionEnd()` use prior public interpretations to reason about partnership obligations. This distinction matters especially in competitive bidding and when the student enters a call that does not qualify. The physical call still has its publicly conveyed meaning.

## 4. Representative UI-to-model-to-UI flows

### A. New Deal, then Commit an opening bid

`App.redeal()` -> `cards.generateBoard()` -> `App.setState()` -> `BidPanel` receives the new board. With North Opens selected, generation uses `isPracticeOpeningHand()` and rotates a suitable hand into the dealer seat. This is a generation shortcut, not the authoritative bidding qualification.

`BidPanel` resets its auction and feedback on a new board. It derives next-turn status, displays the active hand and accepts keyboard input. Entering `1NT` and pressing Commit follows:

```text
BidPanel.handleSubmit()
  -> commitUserCall()
     -> normalizeCallInput() / isLegalCall()
     -> evaluateUserCall() -> evaluateCurrentContextRules()
        -> OpeningBidRules -> candidate requirements/evidence
     -> setAuction([...auction, normalizedCall])
     -> finishBidEntry()
        -> getBidExplanationLines()
        -> setExplanationLines() / onTelemetry()
  -> React re-render: auction rows, active hand, next-turn guidance
```

The explanation describes the *pre-call* auction and hand. React's next render derives the new turn from the updated auction. Invalid input or a mechanically unavailable call does not advance the auction.

### B. Test Deal, then enter a different legal bid

`App.nextTestDeal()` selects the next compatible `RuleTestDeal` from `getRulesBucketTestDeals()`. `makeRuleTestBoard()` constructs its board; the `practiceAuction` and lesson identification accompany it into `BidPanel`.

The Commit path is almost identical to A, except `getRecordedPracticeCorrection()` identifies a different recorded call. `commitUserCall()` evaluates the entered call first and, if needed, also evaluates the recorded call against the same original auction. The recorded call is appended to the physical auction so the intended exercise can continue. `getRecordedCallExplanationLines()` supplies its explanation without needlessly duplicating shared guidance.

The app stops accepting input at the recorded lesson's end, which need not be the end of a legal bridge auction. The lesson's takeaway is revealed then. This is why the practice sequence and rule engine are separate.

### C. Change an agreement (e.g. the 1NT range)

`BiddingSystemControls.onChange` passes the new `BiddingSystem` to `App.changeBiddingSystem()`. The app resets practice-bucket progress and clears an incompatible exercise, but retains the board. `BidPanel` resets the auction/feedback in its effect. The evaluator subsequently receives the new agreements, selects the appropriate rules and applies any agreement-dependent thresholds.

Notice that settings do not change the rule arrays themselves; they change which treatments are active and how their constraints are interpreted.

### D. A competitive NT rebid as a model example

For `1D – 1S – 1NT – Pass – 3NT`, follow the same Commit flow. `auction.ts` routes the turn to `openerRebid`; `getRulesForStage()` selects `OpenerRebidRules`. Search `opener-rebid-3nt-after-overcall-natural-1nt`. Its predicate `openerNaturalOneNtGameApplies()` in `opener-rebidding-functions.ts` uses the shared `evaluateNtProtection()` in `common-rule-helpers.ts`. It credits the publicly promised spade stopper and checks the acting hand's other holdings. The candidate's evidence is returned to `explanations.ts`, where `getOpenerNaturalOneNtGameLines()` or its failure counterpart reports the actual decision.

This is a useful example of the entire architecture in one rule: context, public promises, private qualification, recorded evidence, and feedback. It also illustrates why teaching constraints belong in the model rather than in prose-generation code.

## 5. Suggested top-down reading order

Paths below are relative to the repository root; model filenames are under `src/models/`.

| Pass | Files / entry points | Goal |
|---|---|---|
| 1. Application | `README.md`, `src/main.tsx`, `src/App.tsx`, `src/components/BidPanel.tsx` | Understand state ownership and follow `commitUserCall()` / `finishBidEntry()`. Skim the three smaller UI components and CSS later. |
| 2. Engine | `biddingEvaluation.ts`: `evaluateCurrentContextRules()`, `evaluateUserCall()`, `getBiddingTurnStatus()` | Understand the orchestration before lower-level predicates. |
| 3. Contracts and primitives | `bidding-types.ts`, `cards.ts`, `auction.ts` | Read types as needed; understand hand facts, stage selection, legal calls and the public/private split. Then return to evaluator internals, context matching and suppressors. |
| 4. Rule families | `opening-rules.ts` / `opening-functions.ts`, then responding, opener-rebidding, responder-rebidding, overcalling and advancing rule/function pairs | Follow each declaration into its helper, not every helper in file order. Overcalling includes balancing and defensive rebids; sandwich stages share existing rule arrays. |
| 5. Shared treatments | `common-rule-helpers.ts`, `natural-1nt-partner-calls.ts`, `natural-1nt-interference-partner-calls.ts` | Understand reusable fit, stopper, protection and natural NT treatments. |
| 6. Feedback | `explanations.ts`: `getBidExplanationLines()`, `collectBidFailureLines()`, `appendMatchedCallExplanation()` | Trace dispatch and evidence consumption for the rule family you just reviewed. Avoid reading this large file linearly at first. |
| 7. Tests and coverage | `test-deals-registry.ts`, corresponding `*-test-deals.ts`, `tests/rule-tests.ts`, `tests/stats.ts` | Inspect the prepared hands, auction prefixes, expected call/rule pairs and rejected/ordered candidates. `runAllRuleTests()` is the test entry point. |

Use `docs/spec.md` alongside each rule family for the intended bridge treatments; `docs/rule-tests.md` explains the coverage and testing policy; `docs/by-the-numbers.md` reports generated coverage. `docs/code-style.md` describes the intended top-down, callers-before-callees organization.

A productive review technique is to choose a practice deal, enter its calls, then search the displayed `[RuleID: ...]` in VS Code. Follow that rule's refiner/predicate, evidence and explanation, then find its expected call in the practice definitions and focused tests. This exposes the architecture incrementally while checking real bidding behavior.

Useful commands: `npm run dev` (interactive trace), `npm run test:rules` (production evaluator without React), `npm run project:stats` (coverage), `npm run build` (TypeScript and Vite production build).

**Review invariants:** keep physical calls and stage coverage separate; never use another player's hidden cards to qualify a call; preserve public meanings independently of private eligibility; distinguish generated, rejected and suppressed candidates; and keep the explanation grounded in the evaluated evidence. These are the most valuable cross-cutting properties to keep in mind when reading the code.

