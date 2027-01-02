# Bridge Trainer Spec

## Project Goal

Build a TypeScript and React bridge bidding trainer for guided practice, convention recognition,
and instructional feedback. Teach selected Standard American and modern partnership treatments
through bidding decisions the app can explain reliably.

## Bidding-System Basis and Teaching References

BiddyBop teaches a practical blend of SAYC-based Standard American bidding and widely
used modern treatments. Its teaching references include the ACBL SAYC booklet and
materials by Larry Cohen, Audrey Grant, and Karen Walker; it does not implement any
one author's complete system. `BiddingSystem` defines the executable, configurable
partnership agreements. The commented-out `biddingBaseline` in `bidding-types.ts` is
reference documentation for fixed assumptions, not an active configuration object or
complete specification.

- **SAYC foundation:** five-card majors, convenient minors, a default 15–17 HCP 1NT
  opening, a strong artificial 2C opening, and natural one-round-forcing new-suit responses.
- **Established modern treatments:** 11–12 HCP invitational `1m–2NT` and 13–15 HCP
  natural `1m–3NT` responses, plus optional splinters, Texas transfers, and other
  explicitly selected conventions. These are not necessarily in the ACBL SAYC booklet.
- **Partnership choices:** direct major game-forcing support defaults to a new suit
  followed by a raise, while Jacoby 2NT is selectable under
  `majorGameForceWithSupport`. Against a strong opposing 1NT, natural 2-level
  suit overcalls are the default; compact DONT is optional. 2/1 game forcing is optional.
- **Fixed teaching thresholds:** a weak-two opening currently requires exactly six
  cards and 5–11 HCP; strong artificial 2C requires 22+ HCP without a playing-trick
  exception; three-level preempts use an explicit seven-card and point cutoff.
  These boundaries are executable simplifications, not universal limits of sound
  bridge bidding.
- **Scope limits:** inverted minors, comprehensive slam-convention responses, and
  many later judgment-heavy competitive continuations are deliberately not taught.
  Omitted coverage is not a claim that those bids are unsound or nonstandard.

Distinguish partnership agreements (such as a selected 15–17 HCP 1NT range),
commonly taught guidelines, and BiddyBop-specific executable teaching constraints.
For the latter, explain the selected strength, shape, suit-quality and fit requirements
without presenting precise numerical boundaries as universal bridge laws. Where relevant,
acknowledge that actual playing strength, suit texture, honor concentration, distribution,
vulnerability and the competitive auction can justify shading a threshold or choosing Pass.
This applies equally to supported and rejected calls: a call outside the selected treatment
is not necessarily bad bridge. Use general rule guidance to convey shared qualifications
rather than appending repetitive disclaimers to every hand-specific explanation. Scope
boundaries explain why the decision needs more judgment, not that an unmodeled bid is wrong.
Do not create additional SAYC-versus-modern settings or classification properties
merely to document these differences.

Bidding instruction emphasizes openings, responses, opener rebids, selected responder
rebids, overcalls and takeout Doubles, advances, and selected overcaller/Doubler
rebids. Later judgment-heavy decisions may end with auction-specific scope-boundary
guidance rather than a prescribed call.

## Rules of Engagement

- Use suit letters in code, rule declarations, and documentation: C, D, H, S, NT.
- The GUI may render styled suit glyphs for presentation.
- Use neutral bidding-domain identifiers, not author names, for rule families or functions.
  The selected agreements combine and adapt multiple teaching references.
- Prefer stage-specific rule arrays over unnecessary provenance or knowledge-base wrappers.
  Preserve source attribution in documentation when it helps explain an agreement.
- Keep the core app browser-first with Vite React TypeScript; any desktop wrapper should remain
  outside the core bidding model.

## Code Style

Use `docs/code-style.md` for general coding, comments, refactoring, and code-generation
conventions. This project uses TypeScript and React; code must follow those conventions
where applicable. The spec records the Bridge Bidding Trainer's domain-specific decisions.

## Bidding Terminology

- `Suit` means one of `C`, `D`, `H`, or `S`.
- `Strain` means a `Suit` or `NT`.
- `SuitBid` is the type name for a level plus strain, such as `1C`, `1H`, or `3NT`.
- `Call` means anything a player can say in the auction: a `SuitBid`, `Pass`, `Double`, or `Redouble`.
- `advancing` means responding to partner's overcall or double.
- Use `Call` in auction data, not `Bid`.
- Use `calls: Call[]` on rules, even when there is only one call.
- Do not use both `call` and `calls`.

## Bidding Corpus Snapshot

Rule declarations, distinct rule IDs, practice deals, assertions, and instructional
reach are counted in [`by-the-numbers.md`](by-the-numbers.md), generated by
`npm run project:stats`.


## Rule Data Policy

- Executable bidding rules are organized by auction stage in arrays such as `OpeningBidRules`, `ResponseBidRules`, `OvercallRules`, `AdvanceRules`, and `OpenerRebidRules`.
- `BidStage` uses bidding-process names such as `opening`, `responding`, `openerRebid`, `responderRebid`, `overcalling`, and `advancing`.
- The evaluator derives the current `BidStage` from the board and authoritative auction, then selects the appropriate rule array. React does not tell the evaluator that a seat is opener/responder.
- There is no required flattened `BiddingRules` array.
- Keep rule declarations in the stage-specific `*-rules.ts` files and their refiners and applicability checks in the corresponding `*-functions.ts` files. The evaluator imports stage arrays directly; `common-rule-helpers.ts` contains only helpers needed across stages.
- `BiddingSystem` is the configurable set of bidding agreements for the current practice session.
  Apply the same agreements and fixed teaching assumptions to all four seats, including
  opponents; do not reinterpret opponents' calls under a different partnership system.
- A rule's optional `agreement` selects whether the whole rule is active in the current `BiddingSystem`.
- Prefer concrete, executable declarative `appliesWhen` constraints and distinct rule
  declarations for different meanings. A typed function-valued `appliesWhen` is
  appropriate for clearer domain logic (for example, Guideline of 20); it is
  compiled TypeScript, not string evaluation.
- Use typed `callRefinement` to remove or order candidates within one rule when
  expressing that logic declaratively would be less clear. Do not conceal
  partnership choices inside `BiddingSystem` conditionals.
- Human explanation belongs in `guidance`.
- `meaning` is optional. Use it mainly when the call has a non-obvious or conventional meaning.
- `callCategory` describes the public bidding meaning, for example `natural`, `forcing`,
  `gameForcing`, `conventional`, `invitational`, or `signoff`. `gamePlacement` identifies a
  conventional completion that places game, such as completing a Texas transfer.
  On a descriptive bid in an already established game force, `gameForcing` echoes the
  existing commitment rather than establishing a separate obligation.
- Rule IDs are primarily for debugging, review, diagnostics, and tests.
- Prefer semantic rule properties when cross-rule behavior can be identified clearly that way.
  A narrowly targeted suppressor may use stable rule IDs when the relationship is specific to
  particular rules and adding another semantic tag would make the model less clear.

## Evaluator Flow and Invariants

- `Board` contains the physical `Deal` plus `dealer`. The authoritative auction is a `Call[]` containing every physical call, including passes.
- Derive the acting seat, acting hand, and current `BidStage` from `Board + auction`, then select the rule array for that stage.
- `AuctionEvalContext` contains only public auction information (dealer, acting seat, modeled stage, and auction).
  `makeAuctionPublicContext()` derives it without a board. `RuleEvalContext` extends it with the acting
  hand and hand facts. React supplies board, auction, and the user call rather than choosing a hand
  or role for the evaluator. Public auction helpers use `AuctionEvalContext` when they do not need
  private hand information.
- `getCallPublicMeaning(call, context, system)` interprets a known actual call using its preceding
  auction, not the actual bidder’s hand. It shares mechanical legality, stage, agreement, and auction
  filtering with evaluation. `deriveCallPublicMeaning` declares the public subset of calls for
  rules with executable applicability or refinement. Without a reviewed callback, those rules
  do not establish meaning. Return unknown when no reviewed declaration applies, and ambiguous
  when applicable public declarations conflict; never resolve either using private hand facts.
- `auction.ts` owns shared physical-auction parsing and navigation: contract-bid parsing, seat rotation,
  opener/responder lookup, partnership-call extraction, jump/cheapest-bid calculations, auction
  completion, and stage derivation. Evaluator and rule-function code may both query this lower-level
  module.
- Keep `RuleEvalContext` to broadly useful evaluation state. Do not precompute stage-specific auction
  artifacts such as partner's opening call or responder's call into every context; derive them on
  demand through `auction.ts` when a rule or evaluator path needs them.
- Remove rules whose `agreement` does not match the current `BiddingSystem`.
- Filter the active rules by auction context.
- Evaluate every remaining rule independently:
  - run `callRefinement`, if present;
  - evaluate each surviving candidate against `appliesWhen`;
  - set each candidate's `ruleApplies`;
  - set the parent rule's `ruleApplies` if any candidate applies.
- After independent evaluation, run cross-rule suppressors for relationships that are clearer
  between rules than inside one declarative rule.
- Suppressors may remove otherwise-valid candidates when another bidding treatment has precedence.
- After candidate suppression, preserve this invariant:
  `result.ruleApplies === result.candidates.some(candidate => candidate.ruleApplies)`.
- Sort evaluated rules by descending `priority.rank` when presenting qualified calls.
  Higher rank represents a meaningful preference, even though it does not suppress
  lower-ranked qualifying alternatives. Rank `0` is the default for an unranked rule.
- Rules with the same declared rank, and multiple rules with no declared rank, are
  alternatives without an implied preference among them. Their listing order is not
  a bidding recommendation; choosing among them may require additional judgment.
- Rule declaration order is **not** part of the bidding system. Never use its accidental
  position to decide applicability, suppression, or which call is preferred. Express
  intended preferences with `priority.rank` or hand/auction-specific selection logic.
  Suppressors may reference stable rule IDs for a narrow, documented relationship.
  Any necessary **processing** order among suppressors must be explicit in the evaluator,
  not depend on the locations of the corresponding rule declarations.
- Candidate-call array order also conveys no preference. When multiple calls qualify
  at the same rank, explanations must acknowledge the alternatives rather than
  promoting whichever candidate happens to occur first.
- Rank `-100` is an intentional "present last" sentinel for specialized alternatives that should
  remain visible without competing with ordinary teaching choices, such as Gerber, Blackwood, and
  optional opener-side splinters.
- Refiners operate within one rule; cross-rule suppressors resolve relationships among
  independently evaluated rules.
- Evaluation diagnostics should preserve per-call rejection provenance at the point where a
  candidate is rejected or removed. Explanations should be able to distinguish a specific recorded
  rejection reason from a user call that simply has no modeled candidate. Do not assume evaluator
  or refiner early returns provide a complete rejection history.
- `kind: 'scopeBoundary'` is an explanatory limit on rule judgment, not a bid rule. It creates no
  candidate `Call`. A boundary may be hand-qualified through `scopeBoundaryWhen`, and its guidance
  should explain why the app cannot judge the next bid and what judgment remains. If a
  concrete modeled call applies to the same hand, that call suppresses the boundary.
- Reaching a scope boundary means the trainer cannot reliably judge this decision. It does not
  imply that Pass is correct or that further bidding is impossible. In New Deal, all mechanically
  legal calls remain enterable and feedback can resume if later auction context is modeled;
  recorded Test Deal exercises still stop at their intended endpoint.
- Prior forces tracking uses the dealer, physical auction and agreements, never the board or
  retrospective hand qualification. A publicly forcing call establishes an obligation even when
  the actual bidder made an inappropriate call. Private support strategies retain their instructional
  meaning and evidence without contributing a separate public force; ordinary new-suit response
  treatments determine whether the call is one-round forcing or game forcing.
- A one-round force requires partner's next action if the opponents Pass; a game force persists
  until that partnership bids at game level or higher, beginning with the forcing call itself.
  Substantive opposing action suspends immediate guidance;
  completed-auction feedback may still report the prior game force for an undoubled partscore.
  Do not presume a mandatory competitive action or report a takeout Double left in for penalties as
  an unfulfilled force. Attribute the force to its partnership, including when the opponents are
  choosing their own calls. A responder-Pass rejection may cite only responder's own partnership's
  outstanding obligation. This feedback never blocks a mechanically legal call.
- Game-force satisfaction depends only on the partnership having bid at game level or higher:
  3NT or higher notrump, four or higher majors, or five or higher minors.  This includes unsupported,
  ambiguous and artificial bids and does not characterize their intended meaning or recommend Pass.
  A known conventional game-forcing bid at game level, such as a Texas 4H request, a Jacoby 2NT
  strength reply of 3NT or a major-suit control bid, still requires partner to act for one round
  if the opponents Pass.  Texas 4D is below game and retains the game force until the partnership
  bids game.  The `gamePlacement` category still identifies a conventional game completion for
  public call meaning.  Unknown and ambiguous calls do not establish new forcing obligations.

### User call evaluation execution order

The user-call evaluator (`evaluateUserCall()`) uses `evaluateCurrentContextRules()`
to select and evaluate rules. The main execution path through cross-rule suppression is:

1. `makeRuleEvalContext()` — Derive the acting seat, hand, hand facts and auction stage.
2. `getActiveAgreementRules()` — Obtain the rule collection with `getRulesForStage()` and select
   declarations enabled by the partnership agreements.
3. `evaluateRules()` — Match rules using public auction information (`auctionContextRuleMatches()`),
   then evaluate each matching rule.
4. `getRuleCalls()` — Filter illegal calls and refine legal candidates
   using auction information and, sometimes, private hand facts.
5. `evaluateCandidateCall()` — Evaluate hand requirements and build explanation evidence.
6. Cross-rule suppression — Reconcile independently evaluated candidate calls.

## Instructional Explanation Quality

Explanations are a primary learning feature, not simply confirmation that a call
matches a rule. Before implementing a new explanation family, review its executable
rules, evaluation/refinement/suppression decisions, available `CallEvidence`, relevant
auction meanings, and representative practice hands. Analyze the whole decision family:
qualified calls, plausible near misses, competing descriptions, forcing obligations,
and deliberate judgment boundaries. Report which distinctions already have evidence,
which need a small addition at the actual decision point, and which are not reliably
modeled. Do this analysis even when the family appears small; counting covered rule IDs
or implementing one line per treatment is not a measure of instructional completeness.
Review outcomes may be **Adequate** (existing teaching is sufficient), **Improve**
(a concrete explanation or evidence gap), **Judgment boundary** (limited guidance
without a reliable bid recommendation), or **Integration issue** (evaluated guidance
not delivered consistently). A straightforward Pass, compulsory call, or explicit
scope boundary does not need a custom explanation when shared guidance is sufficient.

For a qualifying bid, teach the *decisive reasoning*: partner's promise and forcing
status; the tested strength, suit length, support, shape, stopper, or suit quality; and
why the chosen level/strain conveys this hand better than a nearby plausible option.
When quoting point totals, distinguish HCP from "total points with length"
and "total points with shortage" (or explicitly qualified support points).
Do not call the HCP-plus-length total "length points" or leave the valuation
ambiguous when it affects an explanation.
Give actual thresholds where they explain the decision. Distinguish declining,
inviting, accepting game, and satisfying a one-round force. Use a compact progression
of facts and choices, not an exhaustive inventory of every card or every possible bid.
A generic paraphrase of the rule's title, the hand's HCP alone, or a bare "qualifies"
is insufficient when the evaluator made richer distinctions.

For a plausible unsupported call, explain the *specific requirement that failed* (or
why a higher-priority treatment excluded it), using the candidate's actual evaluation
history. Distinguish too weak from too strong, inadequate length from inadequate suit
quality, and lacking a fit from deliberately selecting another description. Explain
what the nearby option would require without asserting it is available unless the
engine evaluated it. Do not present unrelated failed rules, invent reasons from an
absent candidate, equate "not modeled" with "wrong," or turn a judgment boundary into
a Pass recommendation. If an auction established a one-round or game force, say why
Pass cannot discharge that obligation even when a specific rebid is outside scope.
Some natural NT attempts are filtered before stopper-failure evidence is available;
do not invent a stopper failure or other rejection reason. Investigate only when a
concrete learner-facing problem can be reproduced.

Keep eligibility, thresholds, suppression, and selection in the evaluator and rule
functions; collect the small amount of structured evidence needed when those decisions
are made. Compose instructional sentences in `explanations.ts`, not inside a refiner or
rule evaluator. Reuse existing evidence and types instead of creating a general-purpose
explanation engine, repeating bridge qualification logic in the UI, or inferring
unrecorded failures. Ensure both student-entered and recorded-substitution paths show
the same useful explanation, without duplicating feedback for a correctly entered
recorded call. Preserve rule IDs in square brackets for diagnostics alongside readable
bridge terminology.

Candidate order within a priority group is for display, not a preference or proof
that the first qualifying call is best. When several calls qualify at the same rank
(or without ranks), say their order does not imply preference; selecting between them
may require judgment. For a rejected call, explain every distinct qualifying call
and rule at the highest priority, including ties. Reuse the matched-call explanation of the candidate's
stored evidence without re-evaluating or changing the entered call. Identify the
comparison call; use its rule title if no hand-specific explanation is available.
Emit shared meaning and guidance once per rule in the comparison; do not promote
one tied candidate because it was declared first. A rejected
call's failed requirement does not establish a better call when no candidate qualifies.
An unjudged recorded practice continuation maintains the exercise's auction; it is
not an evaluated endorsement of that call.

Rule meaning and guidance must remain available in both New Deal and practice mode.
In a practice substitution, omit hand-specific evidence only for the same call
and rule already explained in the current feedback. Omit generic meaning/guidance
if that rule was already explained, even for a different call. Do not globally
remove shared teaching to avoid local repeats.
Deal-specific `practiceGuidance` can supplement normal feedback but must not replace
reusable instruction needed for an equivalent New Deal auction.

Review the *actual wording* across representative qualifying, rejected, ambiguous,
and forcing examples before calling a batch finished. State meaningful limitations and
remaining improvement opportunities in the batch review, even when tests pass. The
rule suite protects bidding behavior; no generic test can certify instructional
quality, and exact-prose regression tests should not be added merely to enforce
editorial choices. Prefer human review of the teaching trace, with focused behavioral
tests only when executable qualification or integration could regress.

Before changing learner-facing explanations, capture a temporary **current-master**
baseline of relevant recorded-call and attempted-call feedback. After the change,
compare rule matches, qualifying alternatives, turn statuses, and every changed
explanation line. Identify deliberate instructional improvements separately from
accidental drift. Do not assume old replay archives still exist or describe an old
local snapshot as a current-master comparison. Keep broad replay tooling temporary;
permanent regression tests should validate evaluated facts and explanation delivery,
not exact wording.

## Constraint Semantics

- Declarative `appliesWhen` fields are conjunctive by default.
- `totalPoints` uses HCP plus length points by default. Rules that value support explicitly use
  `valuation: 'shortage'`.
- Use `shortPoints`, "short points", or "shortage points". Do not use "dummy points".
- `suitLengths` entries are conjunctive.
- If a `suitLengths` entry specifies a concrete suit, test that suit.
- If a `suitLengths` entry omits the suit, apply it to the suit of the candidate call currently being evaluated.
- `auctionContext` decides whether a rule belongs to the current auction; `appliesWhen` decides
  whether the hand qualifies, and `callRefinement` narrows or orders the rule's candidate calls.
- `auctionContext.auction` is optional and always literal. The matcher derives the opening
  partnership's compact non-pass calls from the full physical auction, then every declared call
  must match exactly; `auction` is never made representative by another context field.
- Use `openerCalls` for a small explicit set such as the weak-two openings `2D`/`2H`/`2S`; use
  `openerLevel` and `openerStrain` for semantic families such as any one-level minor opening.
- Opener-rebid rules may instead constrain `responderCall`. `kind`, absolute `level`, and `jump` are
  rule-declaration constraints; the evaluator derives those facts from responder's actual call.
  `jump: 0` requires a non-jump, `jump: 1` a single jump, `jump: 2` a double jump, and omission
  means the rule does not care about jump size.
- `auctionContext.interference` describes the direct action at +1, while
  `sandwichInterference` describes the intervention at +3 after the initial opposing
  Pass and responder action. `none` requires no sandwich intervention; `present`
  matches all substantive intervention, including `other`; `suitOvercall`,
  `ntOvercall`, `takeoutDouble` and `other` require that exact classification. A list
  accepts any listed condition, allowing a rule to apply in uncontested and selected competitive
  auctions without admitting unsupported interventions.  Omission and `ignored` are unconstrained; use `ignored` to document deliberate
  independence from sandwich competition. `present` and `ignored` are matcher
  conditions, not actual classifications. Explicit constraints are checked before
  special NT matcher returns.  Opener/responder rebid rules declaring `none` exclude sandwich
  interference.  Direct `openerRebidAfterInterference` remains independent of sandwich interference.
  A single rule can apply in multiple auction contexts where the public promise, hand requirements,
  forcing status and legal level agree, subject to any additional competitive constraints.
  Otherwise share calculations rather than generalize incompatible rules.
- `sandwichResponseKind` constrains the actual first response after a one-level suit opening
  and a physical opposing Pass. Unlike the structural `responderCall` constraint, it checks
  agreement-dependent public meaning: `naturalOneLevelNewSuit`, `naturalNonjumpTwoLevelNewSuit`, `naturalOneNt`,
  `naturalSimpleRaise`, `naturalInvitation`, `naturalWeakJumpShift`, `higherGameForcingResponse`,
  `naturalGamePlacement`, or `otherResponse` (known but unsupported, currently direct Blackwood).
  The constraint accepts one kind or an array. `sandwichResponseGameForcing` separately requires
  a known public response with or without a game force; an unknown or ambiguous meaning does not
  satisfy either condition. The kind alone does not make an intervention permissible.
  The matcher and `getSandwichInterference` share `getSandwichResponseInfo`, which interprets
  the actual response using the strictly shorter prefix and never the earlier bidder's hand.
  This is a rule-declaration constraint, not another stored auction state.
- Do not put prose such as `text` inside `appliesWhen`.
- Do not put judgment phrases such as "good suit" inside `appliesWhen` unless the code has a defined evaluator for them.
- `supportLength` means length in partner's relevant naturally bid suit for the current stage.
  While responding it is partner's opening suit; on opener's rebid it is responder's suit. It
  describes only the required holding and does not implicitly choose a total-points valuation.
- `balanced` means one of the strict balanced shapes: 4-3-3-3, 4-4-3-2, or 5-3-3-2.
- `balancedOrSemiBalanced` additionally permits 5-4-2-2 and 6-3-2-2: every suit has at least
  two cards and the hand has at most two doubletons.
- Natural 1NT and 2NT opening rules require the strict `balanced` shapes, not
  `balancedOrSemiBalanced`.

## GUI Interaction Design

- A `Board` contains the physical `deal` plus `dealer`; the UI arranges all four seats
  as a compass but normally reveals only the currently bidding hand and its HCP. The user
  can choose to display all hands.
- Random practice generation accepts the dealer as an input and can require the dealer to receive a
  practice-opening hand. Generation and bidding APIs do not assume a particular compass seat.
- Keep one authoritative physical auction. Practice scenarios may insert recorded setup calls,
  but ordinary bidding records each of the user-entered calls for all four seats.
- Model code derives the next physical seat, acting hand, and bidding stage from board + auction.
  React does not select `deal.N`/`deal.S` for the evaluator or label a call as opener/responder state.
- The interaction model permits user-entered calls for all four physical seats and does not require
  an automated bidder to establish auction state.
- Free bidding remains open for user-entered calls and ends after three final passes.
- Selected practice deals start with North as dealer. North need not be the opener;
  preserve initial Passes when a lesson calls for a later-seat opening.
- A selected practice lesson ends at its last recorded call, even when the full bridge auction
  would continue. When the student chooses a different call, evaluate that choice but use the
  recorded continuation to keep teaching the remaining lesson. State that the recorded call
  is the exercise's chosen path, not necessarily the only sound bid.
- Show matching rules, suggested calls, and guidance.
- Report copies the deal, all four hands, auction, selected agreements, and accumulated
  instructional explanation transcript (including rule IDs) for diagnosis. Command-click
  Report also includes recent telemetry. Copying a report does not generate a new
  bidding evaluation.
- The trainer excludes DDS, simulation, scoring, penalty-double/redouble evaluation, and full
  auction judgment. Leave meanings outside the selected bidding system unresolved rather than
  inventing deterministic rules for them.
- Configurable practice-hand/scenario generation belongs in model code rather than React.


## Practice-Deal Design

- Design each deal around a specific instructional point. All four hands should support
  the lesson, not merely make an isolated assertion pass.
- Avoid implausibly high partnership strength that invites unrelated game or slam choices
  unless that is the lesson. Do not apply arbitrary HCP ceilings to genuinely strong auctions.
- Avoid extreme suit distributions and concentrated remaining suits merely to fill unused
  seats. Seven-card or longer suits are appropriate when the lesson calls for them.
- Specify an opponent's hand when its overcall, Double, raise, or other competitive call
  is part of the teaching point. The neutral completion of other hands is not a bidder.
- For unspecified opponents, reproducibly shuffle the unused cards and deal them without
  forcing artificial balanced shapes or equal HCP. Review the result if its cards affect
  how a student would understand the auction.
- Keep recorded auction calls consistent with the stated lesson and required system.
  Avoid unnecessary setup calls that create stronger alternative actions elsewhere.
- Keep a recorded final Pass when deciding to Pass is the instructional point,
  including when that call completes the auction. Otherwise stop a practice
  exercise at its last interesting bid; do not append ceremonial Passes.
- Prefer a few useful contrasting examples over exhaustive deal-specific regression
  assertions. Do not add regression tests simply to police the editorial choice of hands.
- Optional `practiceGuidance` supplements the normal rule explanation only when the
  specific deal needs it. Each note references the zero-based physical `practiceAuction`
  index and acting seat, so one seat can have distinct notes for opening and rebidding.
  Notes appear after the corresponding call is entered or inserted, never before it, and
  appear only when their corresponding recorded call is reached. Unannotated
  decisions need no placeholder entries.

## Continuing Development Guidance

- GitHub `master` is authoritative for committed changes; compare any supplied ZIP
  with current master before editing, and re-fetch files when the user reports
  additional commits. Inspect existing rules, auction routing, practice deals,
  documentation, and explicit omissions before extending a bidding family.
  Favor instructional continuity and partner promises over maximizing executable rule counts.
- Follow `docs/code-style.md` when changing code. Retain the standalone `//` separators
  between bidding rule declarations.
- Write `README.md` for people using the trainer, in ordinary bridge language. Preserve its
  organization and the user's wording; explain real Pass recommendations distinctly from
  situations needing additional judgment. Change coverage statuses only when code changes.
- Practice deals should teach coherent auctions with plausible complete hands and supported
  recorded calls. Prefer selected instructional contrasts and targeted tests for risky rule
  interactions, not mechanical exhaustive regression matrices. Add per-deal guidance only
  when it teaches something beyond the ordinary rule explanation.
- Use a feature branch, a concise agreed commit subject, a pull request, and a
  verified squash merge to master. Prefer targeted build/rule tests; keep temporary
  diagnostic comparisons outside the repository unless explicitly requested.

## Practice-System Decisions

### Opening and valuation fundamentals

- Default 1NT range is 15-17 balanced.

- With the alternate 16-18 1NT opening and our 25-combined-HCP game guideline, shift the
  ordinary 15-17 response HCP thresholds down one. The optional five-card-major 1NT upgrade
  does not lower the response thresholds another point. Existing range-specific rule IDs and
  titles retain their 15-17 wording; their guidance describes both ranges.

- Natural 1NT and 2NT openings use only the strict balanced shapes: 4-3-3-3, 4-4-3-2,
  and 5-3-3-2.

- A five-card-major upgrade into the 1NT range is configurable and off by default.

- An 11-HCP balanced hand does not open a convenient minor merely by counting the length point
  for a five-card minor. The usual balanced `1NT` rebid still promises 12–14 HCP. Marginal
  unbalanced one-level openings and the separate five-card-major opening treatment remain available.

- With no five-card major or suitable natural NT opening, choose the longer minor; on equal
  four-card minors choose diamonds, on equal three-card minors choose clubs. 1D normally promises
  four diamonds but can be three in the exceptional 4–4–3–2 (S/H/D/C) shape. Explain the actual
  exception without cluttering ordinary opening guidance. A natural minimum minor raise has
  6–10 HCP, no four-card major and five-card club or four-card diamond support. 2C therefore
  guarantees eight combined clubs; 2D usually yields eight or more diamonds but guarantees only
  seven. The same public minimum applies to limit and strong-minor support guidance; never infer
  the actual combined length from hidden opener cards.

- The Guideline of 20 is an executable opening-valuation rule for sub-12-HCP first/second-seat hands.

### Natural notrump responses and continuations

- Responding to a natural 20-21 HCP 2NT opening, Pass is available with 0-3 HCP regardless
  of distribution; a qualifying suit response takes precedence. With ordinary 4-10 HCP,
  bid 3NT even when unbalanced if no preferred suit route applies and responder has no void.
  A void with game values and no selected suit route receives judgment guidance, not an automatic
  3NT or Pass. Responder need not personally stop each suit. When Stayman or Jacoby
  is disabled, the corresponding 3C or 3D call may be natural and game forcing with 10+ HCP,
  a five-card-or-longer minor, and an unbalanced hand; opener's basic continuation is 3NT.
  The usual 25-combined-HCP game guideline is not an absolute requirement.

- Stayman and Jacoby transfers are enabled by default.

- After natural 1NT or 2NT, ordinary Stayman replies are one level above the opening: deny
  both majors with D, show H with four or more hearts (including both four-card majors), or
  show S with four or more spades and fewer than four hearts. Jacoby and Texas transfers are
  completed normally at the next required level. After 2NT Stayman finds no major fit,
  responder's 4–10 HCP 3NT requires no void and no five-card-or-longer major still to explore.
  After a Jacoby transfer, the five-card-major choice-of-games 3NT requires balanced shape
  after 1NT or balanced/semi-balanced shape after 2NT, with fewer than four cards in the
  other major. Further opener choice of game is beyond the modeled continuation depth.

- Opener passes direct natural 3NT/6NT/7NT signoffs, natural 4M with Texas off, and weak
  natural 2M signoffs over 1NT with Jacoby off. With Texas enabled, 4H is instead the
  artificial transfer to 4S, so opener must not Pass. A natural 1NT-3m invitation requires
  a six-card minor with at least two of A/K/Q; opener tries 3NT with A/K/Q in that minor
  and otherwise passes. Without Jacoby, natural 1NT/2NT-3M is game forcing: opener chooses
  3NT with exactly two-card support and 4M with three or more cards.

- Over 1NT-2NT, opener declines with the opening-range minimum, accepts at maximum, and
  retains both Pass and 3NT at the middle HCP (16 over 15-17, 17 over 16-18).

- With Jacoby enabled, a direct natural 1NT-3M shows a six-card-or-longer major with slam
  interest. Four of responder's major remains available; a middle-or-better opener may rank
  the cheapest side-suit A/K control below game ahead of 4M while retaining 4M as an option.
  After that side-control reply, responder has an explicit slam-judgment scope boundary:
  no further responder control sequence or slam signoff is executable in this trainer.
  The control bid is not a Pass suggestion.

- Direct 4NT over natural 1NT/2NT is quantitative, not ace-asking. With a minimum 1NT
  opener decline with Pass, with a maximum accept with 6NT, and keep both as judgment
  alternatives at middle HCP. Over a 20-21 2NT opening, 20 declines; even at 21 HCP,
  accepting a balanced 11-12 HCP invitation depends on trick-taking prospects.

### One-level major responses and opener rebids

- Standard two-level new-suit responses are the default; the 2/1 game-force treatment is a separate agreement.

- Standard non-forcing 1NT responses to a major are the default. `majorOneNtResponse: 'forcing'`
  means opener may not pass an unpassed responder’s 1NT. With 2/1 and `majorOneNtResponse: 'nonForcing'`, the combination is the
  common semi-forcing treatment: 1NT shows 6-12 HCP rather than Standard's 6-10, and
  opener may Pass. With `majorOneNtResponse: 'forcing'`, an unpassed responder's 1NT
  remains forcing; a previously passed responder’s 1NT is nonforcing even on the three-card
  invitational-support route. A previously passed responder cannot establish a 2/1 game force,
  and opener’s modeled natural 2/1 continuations require an unpassed responder.

- With a forcing 1NT response to a major, opener first makes any suitable natural rebid. If no
  descriptive action exists, opener manufactures a minor: normally at least three cards, choosing
  the longer minor, but exceptionally `2C` on two cards when neither minor has three. Responder
  cannot infer an eight-card club fit from five clubs alone; six suffice opposite this fallback.

- The chosen direct `1M-3NT` treatment shows 13-15 HCP, 4-3-3-3 shape, and exactly three-card
  support for opener's major.  The opening major is therefore a known 5-3 or longer fit, so `4M`
  is presented ahead of Pass.  With 18-21 HCP, quantitative `4NT` is also available between `4M`
  and Pass.  This project explicitly treats that `4NT` as quantitative in this direct-3NT family.

- A direct `1M-4M` response with five-card support and fewer than 10 support points is a natural
  preemptive signoff. Opener Passes in the executable treatment; exceptional slam-oriented
  continuations remain judgment rather than receiving a deterministic rule.

### Major support and game tries

- Splinters and Texas transfers are enabled so they can appear as candidate options and explanations.

- The existing `splinters` agreement also governs opener-side splinters. Opener-side splinters
  use rank `-100` so their teaching explanation remains visible without competing with ordinary
  rebids.

- After uncontested `1M-Pass-2M-Pass`, a voluntary `3M` shows six or more trumps
  and invites game with 17-18 shortage-adjusted support points. After a natural suit
  overcall or takeout Double, `3M` can instead be a non-invitational competitive bid
  with six or more trumps and 12-16 support points. The two meanings use separate
  auction-context rules. Natural help-suit game tries use a 3+ card side suit.

- After `1M-2M`, a natural balanced `2NT` game try uses 17-18 HCP, not shortage-point
  valuation. Natural help-suit game tries use shortage points.

- After `1M-2M`, opener can bid `4M` with 19+ shortage-adjusted support points;
  this does not force every unusually powerful hand to sign off in game.  When opener
  has the required five-card trump support and singleton/void, the optional opener
  splinter also has no upper support-point limit.  Further slam exploration depends on
  playing strength, controls, and partnership agreements outside this selected treatment.

- With the `jacoby2NT` major-support agreement, responder's `2NT` is artificial and game forcing
  with four-card-or-longer support and 13+ support points.  Opener describes distribution before
  generic strength: a three-level new suit shows singleton/void; a four-level new suit shows a good
  five-card-or-longer side suit, using at least two of A/K/Q/J as the executable quality threshold.
  When both descriptions apply, shortness ranks ahead while the side-suit call remains visible.
  With no singleton or void, `4M` shows a minimum through 13 HCP, `3NT` shows 14-15 HCP, and `3M`
  shows 16-21 HCP with slam interest.

- After a four-card `1M-3M` limit raise showing 11-12 support points, opener revalues with
  shortage points: 12 declines, 14+ accepts in `4M`, and 13 keeps both Pass and game available
  as a judgment case.

### Minor responses and opener rebids

- After a forcing one-level new-suit response to a minor, a minimum opener without a descriptive
  rebid may repeat exactly five cards in the opening minor at the two level. Normally a repeat
  promises six cards; responder needs three cards for a guaranteed eight-card minor fit here.
  A very strong opener with six or more cards in a minor but no accurate rebid instead receives
  auction-specific judgment guidance. The trainer does not widen the 17–18-point invitational
  jump-repeat range to invent a recommended bid, and opener must still respond to the force.

- Opener-rebid reverse classification uses the actual response and cheapest legal second-suit bid.
  A natural jump in a suit whose non-jump bid is already a reverse is not treated as an ordinary
  maximum jump shift.  For example, 1C-1H-3D because 2D is a reverse, pushing partner to 3C.

- After `1m-1NT`, a natural `3NT` rebid is 20-21 HCP with semi-balanced but not strict-balanced
  shape, with the shared NT protection assessment. A strict-balanced 20-21 HCP hand belongs in
  the 2NT opening. Quiet responder 1NT promises balance, not stoppers; direct competitive
  natural 1NT promises the original opposing suit stopped. The same protection assessment
  applies to the selected strong competitive 3NT rebids, but a suit introduced after responder's
  1NT requires opener's actual basic stopper. Retain other natural suit actions; when none fits,
  strong game values without suitable protection receive strain judgment, not an invented Pass.
  The descriptive 18–19 HCP balanced or semi-balanced 2NT invitation after a natural 1NT
  response retains its existing qualification (including the later opposing stopper in sandwich
  competition). It does not promise comprehensive suit protection; subsequent invitations and
  acceptances retain their existing strength, shape and fit requirements.

- After a standard natural `1m-2m` minimum raise, opener passes with 12–16 length
  points or invites with 17–18 by raising to three.  Natural 3NT game placement requires
  19+ length points and at most 21 HCP, with the NT requirements below.  After a natural
  `1m-3m` limit raise, 12–13 length points permit Pass; natural 3NT requires 14+ length
  points and at most 21 HCP with the same NT requirements.

- Ordinary minor-raise 3NT requires balanced or semi-balanced shape, no void, basic stoppers
  in at least two outside suits and a basic stopper in every outside doubleton.  In a quiet
  auction only, an agreed minor of seven or more cards headed by AKQJ, no void, and basic
  stoppers in all outside suits provide an alternative to the ordinary shape requirement.
  A, Kx, Qxx and Jxxx or better are the shared basic-stopper approximation.  AKQJ is a
  conservative executable solid-suit approximation shared with the weak-two 3NT rebid,
  not a guarantee of running the suit.  Less solid suits, transportation and partner's
  unpromised outside honors remain matters of judgment.

- Natural five-minor game placement requires nine or more guaranteed combined trumps
  (responder promises five clubs or four diamonds), a singleton or void, and 16–21 HCP
  with 21+ shortage points after a simple raise or 13–21 HCP with 18+ shortage points
  after a limit raise.  Preserve independent partscore or invitational candidates and
  the existing preference for 3NT when both games qualify.  With game interest but
  neither selected game placement, provide judgment guidance rather than inventing
  a contract.  Inverted minors, stopper-showing continuations and four-minor invitations
  are not modeled here.

- After a natural `1m-2NT` response showing 11–12 HCP, balanced shape, and no four-card major,
  opener declines with 12–13 HCP or accepts with 13–21 HCP when the NT suitability checks qualify.
  The acceptance uses HCP, not distribution points.  At 13 HCP both choices can qualify.
  Ordinary acceptance requires balanced or semi-balanced shape and no void; the quiet
  seven-card AKQJ-headed minor exception requires a basic stopper in all three outside suits.
  Game interest without a selected acceptance or decline receives strain-selection judgment
  guidance rather than an invented contract.

- When partner has described a balanced natural NT hand, contract-placement rules can assess
  the acting hand's own basic stoppers together with any specific opposing-suit stoppers
  publicly promised by partner's earlier competitive NT bid.  Balance alone does not promise
  particular honors.  The selected NT contract-placement treatment excludes the original suit from
  the protection count only with five or more cards; at most one assessed suit may be unstopped,
  and that holding must be at least three cards or Qx.  Qx is partial protection, not a basic
  stopper.  Direct competitive acceptance may be unbalanced, including a void in the suit
  partner has promised to stop, but not an unrelated unprotected void or singleton.  A new
  naturally bid opposing suit introduced after the NT response requires opener's own basic
  stopper.  The quiet and sandwich acceptance shape restrictions remain distinct from direct
  competition.  These are selected teaching checks, not guarantees of nine tricks.  Evidence
  retains the actual checks and distinguishes own stoppers from public promises; later calls
  retain their public meaning regardless of private qualification.

- The shared NT protection assessment also applies to the selected direct, contested,
  weak-two and sandwich defensive invitations and game acceptances after a natural NT advance.
  The advance promises balance and stoppers in the naturally bid opposing suits known before
  that advance.  A negative Double does not promise an additional stopper.  A natural suit
  overcaller may exclude the original suit with five or more cards; a takeout Doubler assesses
  all four suits.  A singleton or void in a publicly stopped opposing suit is permissible
  when the other protection requirements qualify.  Weak-two suit-overcall acceptance uses this
  assessment instead of requiring balanced or semi-balanced shape.  All existing strength
  ranges, public meanings, nonforcing declines and scope boundaries are retained.  Descriptive
  NT bids after suit advances retain their own balance and actual stopper requirements.

- A direct natural `1m-3NT` response is a signoff showing balanced 13-15 HCP with no four-card
  major.  Pass remains available for opener.  With 18-21 HCP, opener may also bid quantitative
  `4NT` to invite 6NT; the trainer presents the slam try ahead of Pass but retains both as judgment
  choices.  In this family `4NT` is quantitative, not Blackwood.

- After Standard `1D-2C`, `2H`/`2S` retain ordinary reverse strength.  A cheap `2D` rebid can be
  five cards when a minimum opener has no better call.  Responder normally shows four or more
  clubs (11+ HCP in Standard, 13+ and unpassed in 2/1); ordinary club raises require four-card
  opener support.  Standard 2NT shows balanced 12–14 HCP, or 12–15 when the opening 1NT range
  is 16–18.  Extra strength without an accurate natural rebid or normal club support receives
  judgment guidance rather than an artificial raise or an automatic game bid.

- After 2/1 game-forcing `1D-2C`, opener describes shape without traditional reverse-strength
  implications: rebid `2D` with five or more diamonds; otherwise show a four-card major up the
  line; otherwise usually rebid `2NT`, with `3C` available when notrump is unattractive.

### Responder after an invitational opener jump-repeat of a minor

After an uncontested `1m-Pass-1M-Pass-3m-Pass`, opener has shown 17-18 length
points and a six-card minor. The jump repeat is invitational, not game forcing.
A minimum 6-9 HCP responder with at least two cards in the minor may Pass;
a responder with 11-12 balanced HCP, a four-card original major, and a basic
stopper in both unbid suits may bid natural `3NT`. Borderline game decisions,
a long major, weak minor support, and unusually strong hands instead receive
scope guidance. These rules do not transfer to a 1NT response, another opener
rebid, or a competitive auction.

### Responder's natural 2NT after a 2/1 game force and New Minor Forcing boundary

In an uncontested two-over-one game force, responder's natural 2NT after an
opener suit rebid describes a balanced 13+ HCP hand without a preferred known
major fit, with no upper strength limit. It **does not** require responder to hold a stopper in any unbid suit;
the game force remains in effect and opener must continue. Natural 3NT remains a
separate contract-placement decision and requires the selected basic stoppers
in every remaining unbid suit, balanced shape, game-going strength, and no
preferred major fit.  Economical forcing repetitions of a six-card response suit and slow
major raises with the selected support and extra values likewise have no upper strength limit.
Direct game placement and acceptance retain their ordinary game-strength windows.

### Exceptional natural three-card minor responses

After an uncontested 1C or 1D opening, an unpassed responder with 13+ HCP may
occasionally bid a three-card unbid minor (1D or 2C) when no four-card major exists
and no ordinary direct natural NT response fits.  Balanced 13–15 HCP still has the
ordinary 3NT treatment.  The public meanings and forcing obligations are unchanged:
1D and Standard 2C force one round; 2/1 2C forces game.  No two-card responses or
new competitive treatment are introduced.  Opener assumes normal four-card length
and retains ordinary support requirements and shortage valuation, including direct
minor-game raises.  Explanations distinguish normal support from a guaranteed fit.
Responder uses actual suit length when choosing the contract; natural 3NT after
1C–1D–1NT uses the public 12–14 HCP range, and after 1C–1D–2D or 2/1 1D–2C–3C
requires ordinary balanced game values and stoppers in the unbid majors.  Further
forcing minor-support decisions are deferred.

Strong minor-support hands with no four-card major, fewer than three cards in the
other minor, and no suitable direct NT response receive explicit judgment guidance.
The analogous long-major-support gap under newSuitThenRaise is also a boundary;
Jacoby 2NT, splinters, and the existing conservative limit-raise fallback remain
available when their agreements and hand requirements qualify. Direct Blackwood
must not become the automatic sole response for these exceptional support hands;
its public meaning and ordinary qualification elsewhere remain unchanged.

Quiet natural 3NT after 1C–1D–2C, Standard 1D–2C–2D, or Standard 1D–2C–3C
uses the selected balanced 13–16 HCP window and basic stoppers in both unbid majors.
After 2/1 1D–2C–2D, natural 3D with 13+ HCP and three or more diamonds confirms
at least an eight-card fit opposite the five-card repeat; it does not limit strength
and retains the established game force. No new Standard forcing minor raise,
direct responder game raise, two-card response, or inverted minor agreement is introduced.
These selected thresholds are conservative trainer policy, informed by Karen Walker
(https://www.kwbridge.com/rebids2.htm) and Larry Cohen's 1D–2C treatment
(https://larryco.com/bridge-articles/two-over-one-gf-part-10-after-1d-2c).

After Standard 1D–2C–2NT (or the corresponding major-opening auction), a balanced
responder may Pass with 11–12 HCP or choose 3NT with 13+ HCP when opener's public
maximum plus responder's HCP is below the selected 33-HCP NT slam guideline.
Use the same minimum balanced 2NT range as opener: 12–14, or 12–15 specifically
after 1D–2C with the 16–18 opening NT agreement.  Possible slam strength receives
judgment guidance; quantitative 4NT is not an executable continuation in this family.

After a one-level natural major response and opener's 12–14 HCP balanced 1NT
rebid, the trainer's natural signoffs and invitations remain in place. With
exactly five cards in responder's major, some of these decisions may be less
certain because opener could have three-card support. Many partnerships use
**New Minor Forcing** to investigate this fit. The convention is not executable
in this trainer; its artificial bid and opener/responder continuations would
need to be added as a coherent sequence, not as an isolated recommended call.

### Jump-shift treatments

- Under the weak jump-shift agreement, responder uses a single jump in a six-card-or-longer new
  suit with 4-7 HCP.  With multiple qualifying suits the trainer chooses the longest, breaking an
  equal-length tie with the higher-ranking suit.  After a major opening, normal three-card-or-longer
  support takes priority over the weak jump shift.  Opener normally Passes; exceptional continuations
  with unusual strength and fit are left to judgment rather than modeled as deterministic rules.

- Under the classic strong jump-shift agreement, responder uses a single jump with 17+ HCP and a
  good one-suited 5+ card suit; the executable suit-quality threshold is at least 5 HCP in that suit.
  With two 5+ unbid suits, responder instead starts naturally in the higher-ranking suit and plans to
  show the lower-ranking suit later.  The strong jump shift is game forcing.  Opener first prefers an
  economical raise with three-card support; otherwise opener can repeat a 6+ opening suit, show a
  four-card second suit, or rebid notrump with balanced/semi-balanced shape at the cheapest legal
  level.  Extra strength is shown later rather than by unnecessary jumps.
  On responder's next turn, combine opener's publicly promised minimum major lengths with
  responder's actual cards to recognize an eight-card fit.  With 17+ HCP, choose a known major
  game or raise opener's 2NT to 3NT with balanced distribution and no known major fit.  A known
  major fit can also justify correcting 3NT to major game.  Recommend accepting an appropriate
  already-bid game by Passing only with 17–18 HCP.  Switching between already-bid major games,
  uncertain strain choices, minor-fit decisions, and slam exploration remain judgment choices.
  With 17+ HCP and a known eight-card fit in a major opener has shown, also allow that major
  at three when it is the cheapest available bid in the suit.  This natural fit confirmation
  echoes the original game force and leaves more room for slam exploration; it promises no
  additional strength and its subsequent continuation is not taught.  Pass below game is
  never a modeled continuation.

### Weak-two and three-level preempts

- Weak `2D`/`2H`/`2S` openings use 5-11 HCP, exactly six cards, and a good suit: at least two
  of A/K/Q or at least three of A/K/Q/J/T.  Three-level preempts use exactly seven cards, the
  same good-suit test, and stay below ordinary one-level opening values.  Vulnerability and
  playing-trick estimates remain guidance rather than executable board state. At 11 HCP,
  an ordinary one-level opening may also qualify and is presented ahead of the weak two;
  evaluate the more descriptive opening rather than preempting automatically.

- After a weak two, raises are non-forcing while `2NT` and natural new suits are forcing.  The
  Guideline of 17 (responder HCP plus cards in opener's suit) is a rough executable trigger for
  game investigation, not a playing-trick calculator.  After `2NT`, a 5-8 minimum repeats the
  preempt suit; a 9-11 maximum shows a side ace/king feature; AKQJ in the six-card opening suit
  is the app's conservative executable approximation for the special solid-suit `3NT` message.

- After responder raises a weak-two preempt to three or four of the opening suit, or a
  three-level preempt to four of the opening suit, opener ordinarily Passes.  Those
  raises are nonforcing; this does not extend to the forcing 2NT inquiry or new suits.

- After a three-level preempt, the app models Pass, trump-count raises, and forcing natural new
  suits below game when their structural requirements are known.  Direct game placement based
  only on expected playing tricks remains guidance rather than an invented HCP threshold.

### Strong 2C opening and continuations

- The artificial strong `2C` opening remains 22+ HCP in the executable treatment.  Responder's
  `2D` is an artificial waiting bid available with any strength or distribution.  With about 8+
  HCP, responder can instead make a positive response in a good five-card-or-longer suit, using
  the shared two-of-top-three or three-of-top-five honor test, or bid `2NT` with any balanced hand.
  Positive responses are game forcing; `2D` remains available but is presented behind a qualifying
  descriptive positive response.

- After `2C-2D`, a balanced opener rebids `2NT` with 22-24 HCP, `3NT` with 25-27, or natural `4NT`
  with 28-30.  No extra qualification is imposed beyond the app's ordinary balanced-shape
  definition and the stated HCP range.  With an unbalanced hand, opener instead shows the longest
  five-card-or-longer suit economically, choosing the higher-ranking suit when equal five- or
  six-card suits are available; that natural suit rebid is forcing.

- With 22+ HCP and a 4-4-4-1 hand after the 2D waiting response, opener has no five-card
  suit for a natural rebid and is not balanced for a notrump rebid.  The app gives an explicit
  guidance boundary: opener must continue, but choosing the descriptive call requires
  judgment or additional partnership agreements not modeled here.

### Ace-asking and slam treatments

- Gerber after a notrump opening and Blackwood after a suit auction are baseline conventions rather than configurable agreements.

- Gerber and Blackwood are rare, specialized ace-asking treatments rather than general slam
  tries. They use priority rank -100 so they remain visible but sort after ordinary descriptive,
  quantitative, and signoff choices.

## Intentionally Unmodeled or Guidance-Only Bidding Treatments

These treatments are deliberate scope boundaries. They are omitted from executable rules, or kept
as explanation-only guidance, because the trainer cannot assign them a sufficiently deterministic
meaning without adding disproportionate judgment or partnership-specific machinery.

### Rare three-card raise after a one-level new-suit response

- Design: Guidance only. Normal executable raises use four-card support. Guidance may mention that a
  good three-card holding can occasionally justify a raise when notrump or another rebid is
  unattractive.
- Reason: This is a judgment treatment. Good support quality plus awkward shape can justify it, but
  there is no crisp enough criterion for the trainer to recommend it reliably.

### Strong `2C` playing-trick exceptions

- Design: Omitted from executable rules. The strong-`2C` rule uses 22+ HCP and may explain that
  highly distributional hands can be awkward to describe. The trainer does not lower the 2C HCP
  threshold by counting playing tricks.
- Reason: Playing-trick exceptions are less mechanical than the chosen 22+ HCP treatment and add
  little value for the trainer's focus on common, foundational contract bridge bidding.

### Partnership-specific higher rebids after a one-level new-suit response

- Design: Assign no executable meaning where no treatment has been selected. Examples include an
  undefined `3NT` rebid and jumps such as `1C-1H-3D`, where the economical `2D` rebid is already a
  reverse. Ordinary natural jump shifts and the configured double-jump splinter treatment remain
  executable when their meanings are identifiable.
- Reason: The bidding material labels these higher calls as partnership agreement without assigning
  one universal meaning. Inventing meanings would be worse than omitting the calls.

### Specialized jumps and higher-notrump continuations after a 2/1 game force

- Design: Use the core economical shape-showing rebids and leave specialized jumps and
  higher-notrump meanings unresolved. Guidance may explain that those calls can carry
  partnership-specific meanings.
- Reason: Once game is forced, specialized continuations add substantial agreement-specific detail.
  The trainer gets most of the teaching value from economical support, second-suit,
  long-opening-suit, and notrump descriptions without selecting a detailed 2/1 convention package.
  The specialized solid-six-card `3D` exception after `1D-2C` remains guidance-only.

## Competitive Bidding Design

Practice scenarios may use recorded setup calls to reach a bidding decision. Recorded setup calls
establish physical auction context; they are not outputs of an opponent-bidding model. If the user
diverges from a recorded auction, subsequent physical calls remain explicit user-entered calls.

The evaluator removes contract calls that fail to outrank the last bid *before* call refinement.
`OvercallRules` cover direct, non-jump natural suit overcalls and informational takeout doubles
after one-level suit openings. A natural one-level overcall normally requires 8–17 HCP,
with a good five-card suit or any six-card-or-longer suit. A 7-HCP exception needs
an unusually good five-card-or-longer suit with two of A/K/Q and the ten.
Natural non-jump two-level overcalls require a good five-card-or-longer suit
(two of A/K/Q or three of A/K/Q/J/T). They normally require 12–17 HCP,
with length-based exceptions: 11 with six, 10 with seven, or 9 with eight or more.
The trainer does not evaluate vulnerability, which may affect practical decisions.
An ordinary takeout double requires at least 13 points with shortage and three or more cards
in every unbid suit; an 18+ HCP strong-hand exception has no distribution requirement. Strong
playing-strength exceptions below 18 HCP remain judgment-only. The double is informational, never
a generic penalty-double rule.
After a one-level suit opening, an ordinary takeout Doubler's uncontested rebid
following advancer's cheapest major-suit response follows a support-point ladder:
13–15 shortage-adjusted points may Pass; 16–18 with four-card support raise
economically to two; 19+ with four-card support jump to three to **invite** game.
Advancer's cheapest suit response was forced and may have almost no HCP, so the jump
to three is nonforcing. A strong 18–21-HCP Double with four-card support can make the
same invitation. Direct game over that minimum response is reserved for exceptional
22+ HCP with four-card support. A separate invitational jump *by advancer* can be
accepted at game with the previously selected strength/support tests. Do not confuse
this takeout-Doubler rebid invitation with an opener's invitational major raise.
The later decision by advancer to accept or decline a three-level invitation is
outside the currently selected overcaller-rebid teaching depth.
 Natural 1NT overcalls use 15-18 HCP, strict balanced shape,
and A, Kx, Qxx, or Jxxx in opener's suit as a simple stopper approximation. Preemptive
jump overcalls use the shared good-suit test with six cards at the two level (5-11 HCP),
seven at the three level (under 10 HCP), or eight at the four level (under 10 HCP).
These exact lengths and HCP interpretations are deterministic choices from the chosen
weak-hand treatment. After a two- or three-level jump overcall followed by responder Pass,
advancer's economical natural new suit at or below three is forcing for one round.  With
both intervening opponents passing, the jump overcaller raises that new suit at its
cheapest legal level when three-card support reaches only three; a four-level raise needs
four trumps, an A/K, or QJ in the suit.  Otherwise, the overcaller returns to the
original long preempt suit at the cheapest available level through four.  This rebid
satisfies advancer's one-round force without suggesting extras.  Further advancer rebids,
NT, second suits, and other high-level judgments remain outside the selected treatment;
no automatic Pass is allowed over the forcing new suit.

Competitive natural suit-overcaller rebids after responder acts follow the advancer’s
actual meaning: simple and weak jump raises are nonforcing, an artificial support
cuebid and natural two-/three-level new suits require an answer, and a responsive
Double after a raise asks for an unbid suit rather than penalties. With both
unbid suits holding four cards and both available at the same level, the overcaller
bids up the line (clubs before diamonds); there is no convenient-minor-opening
preference in this auction. With a strong support cuebid establishing an eight-card
major fit, an overcaller with 16+ HCP and five or more cards in the overcalled
major may bid game. The otherwise economical return at the four level can be
forced by the auction and does not independently promise extra values. For
ordinary simple raises, a direct major game continues to require the separately
selected 16+ HCP and six-card overcall treatment. These are distinct decisions.

Natural 1NT-overcaller rebids keep the selected 15–18 HCP overcall range while
advancer's invitation thresholds follow the configured 1NT partnership agreement.
After uncontested natural 2NT or quantitative 4NT invitations, borderline values
permit either accepting or declining. A natural three-level minor invitation
calls for a fitting A/K/Q to accept at 3NT. Direct three-level major responses
have agreement-dependent natural or slam-interest meanings. When responder
interferes naturally over a 1NT overcall and advancer Passes, overcaller may also
Pass regardless of HCP; it is not an HCP-based game-invitation decision. A natural
2NT invitation from advancer after that interference retains the separate
selected acceptance/decline strength boundary. No artificial transfers are
re-enabled when responder has interfered naturally.

After a weak-two takeout Double, a compulsory economical suit advance may be
weak, while a jump, natural notrump, or cuebid has a separate meaning. After a
natural two-level suit overcall of a weak two, advancer's cuebid establishes
strong support and forces a reply. With at least 16 HCP and a five-card or
longer overcalled major, game may be bid directly; six cards are not necessary.
An ordinary constructive raise continues to require the selected stronger
six-card overcall for direct major game. Natural new-suit advances remain
forcing one round; Pass is not inferred as a response when no reliable rebid
qualifies. Lebensohl and further judgment-heavy continuations remain outside
this selected treatment.

The direct overcalling Pass rule remains a fallback through 17 HCP after selected
one-level and weak-two openings. A qualifying overcall or informational Double
suppresses that Pass. Against an artificial strong `2C`, strong `2NT`,
three-level suit preempt, `3NT`, or four-level-or-higher opening, the app
provides scope guidance rather than recommending Pass. Opposing strong-1NT defenses
have their own agreement-sensitive boundaries below. Fourth-seat balancing is
separate from direct-seat defense.

`responding` is the stage after the opponent's first call following an opening. The competitive
rule model does not infer Pass merely because no candidate remains.
Double is evaluated only for specifically declared informational treatments, never penalties.

### Optional defense over an opposing strong 1NT

`BiddingSystem.dont` defaults to `false`. All four seats share the same choice.
With DONT disabled, direct 2C/2D/2H/2S are natural, six-card-or-longer sound
suits with 7+ HCP, not relays or two-suit announcements. Advancer's selected
natural Pass, competitive 3X raise, and economical independent two-level new
suit are nonforcing; the overcaller can Pass. After responder's selected negative
Double or natural-suit action, advancer can also take suitable natural actions,
but unsupported further competition has an explicit judgment boundary.

With DONT disabled, the selected three-level raise of a natural 2X overcall is
competitive and nonforcing, not a game invitation. With exactly three trumps it
requires 7–10 total points with shortage and 6–9 actual HCP; with four or more
trumps it requires 4–10 total points with shortage and 4–9 actual HCP. Two-card
support does not qualify. Strong support (three or more trumps and either 11+
total points with shortage or 10+ HCP) reaches a judgment boundary. A quiet
13+-HCP misfit without a suitable economical new suit also reaches a boundary;
a poor-fit 11–12-HCP hand may still Pass. These are selected teaching thresholds,
not a general law of competitive bidding.

The economical independent new-suit advance after a natural 2X overcall is a
nonforcing offer to play, requiring 7+ actual HCP, a six-card-or-longer new suit,
at most one card in the overcalled suit, Klinger's suit-quality score of at least
10, and the existing preemptive honor-quality test. The quality score is suit
length plus A/K/Q; J counts with A/K/Q present, and 10 counts with A/K/Q or J. These
Pass, raise and new-suit advance treatments are also selected after responder's
negative Double or an economical natural two-level suit response when legal; no
general advancer Double or Redouble is supplied. When responder interferes
naturally, the opponent's actual suit restricts available new suits. After a
nonforcing raise or independent suit advance and the original 1NT opener Passes,
the overcaller may Pass regardless of HCP or support for advancer's suit. That
automatic Pass does not extend to opener's renewed competition or to an
advancer Pass that would leave the overcall doubled.

A negative Double by the original 1NT responder after DONT-off natural 2C/2D
requires both majors to be at least four cards; after 2H it requires four
spades, and after 2S four hearts. All require no more than two cards in the
overcalled natural suit and at least 8 HCP under a 15–17 opening (7 HCP under
16–18). This shortness constraint applies after a natural overcall of our
**1NT opening**, not after our natural 1NT overcall of a suit opening or when
DONT is on. The natural-defense direct Double of an opposing strong 1NT has
a penalty-oriented possible partnership interpretation, but the app does not
recommend it from HCP alone or implement general penalty/rescue continuations.

For the opening 1NT partnership, a negative Double promises the unbid major(s)
and shortness in the opposing natural suit; selected natural two-/three-level
responses are nonforcing. Opener can show an economical four-card fit, select
an appropriate notrump contract with the actual opposing-suit stopper, Pass
selected nonforcing responses, or reach an explicit boundary. The same apparent
2H or Double has different instructional meaning when DONT is on. DONT-on
retains the existing artificial conventional meanings, basic advancer relays,
and selected pass-or-correct overcaller rebids, without general later competition.
With DONT enabled, an 18+-HCP hand without a qualifying conventional action
reaches a boundary: conventional Double is artificial, not penalty. With DONT
disabled, a strong hand lacking a suitable natural suit also reaches judgment
guidance rather than an assumed penalty Double. Concrete qualifying calls
suppress those boundaries.

The compact DONT defense omits the optional 2NT game inquiry, a delayed
Double-then-2S stronger-spade distinction, and general pass-or-correct
continuations after responder competes. Neither mode adds a universal penalty
Double. The unrelated natural 1NT *overcall of a suit opening* retains its
existing responses.

### Fourth-seat balancing after a one-level suit opening

After `1x–Pass–Pass`, fourth seat uses a separate balancing stage, not the direct-seat
overcall rules. A non-jump natural suit balance needs 6–14 HCP at the one level or 8–14
at the two level; a good five-card suit is required, except that six cards suffice at
the one level. Natural 1NT shows 12–15 HCP, balanced, with an opening-suit stopper.
An ordinary takeout Double needs 8–15 HCP, at least 10 shortage points, at most two
cards in opener's suit and three or more in each unbid suit. A strong balancing Double
needs 16+ HCP and no more than three cards in opener's suit. Pass can coexist with a
marginal balancing action; it is not an inferred default when no other rule qualifies.
Balancing jumps and partner's subsequent actions are guidance-only. Reopening by the
original opener after an opponent overcalls is a different, separately limited auction.

### Sandwich-seat infrastructure and scope

After a one-level suit opening, an actual Pass by the next opponent, and a legal
contract response, the fourth physical player is the sandwich overcaller. This is
distinct from direct advancing and from fourth-seat balancing after two Passes.
The stage offsets are relative to the actual opening, including any pre-opening Passes.
At +3 the stage is `sandwichOvercalling`; a fourth-seat Pass preserves ordinary
opener rebids. A substantive, legal sandwich intervention admits +4 `openerRebid`,
+5 `sandwichAdvancing`, +6 `responderRebid`, and +7 `sandwichOvercallerRebid`, including
physical Passes by opener or the initial opponent. Auction completion takes precedence;
there is no general sandwich continuation tree at +8 or later. These stages identify
physical roles, not judgments of call suitability. Unimplemented decisions receive
unjudged guidance, never an inferred Pass.

The selected scope excludes sandwich intervention after NT or two-level and higher
openings. A strong NT or strong two-level opening reduces the usual constructive
competition opportunities, while preempts restrict bidding space even when opponents
have values. Artificial responses and vulnerability-sensitive defense also require
distinct treatments. This is a teaching-scope limitation, not a claim that interference
in those auctions is always inadvisable. No specialized boundary rule is implied by
an unmodeled stage; existing quiet opening-partnership continuations remain available.

`getNextBiddingRuleStage` in `auction.ts` uses physical auction information and receives
the active `BiddingSystem` on every call (existing direct competitive stage gates depend
on agreements). The sandwich stages do not depend on the public interpretation of
responder's call. `getSandwichInterference` in `biddingEvaluation.ts` uses the existing
public-call interpreter on the strictly shorter response prefix, never retrospective
private hand eligibility. It recognizes the selected natural economical suit, natural
1NT and takeout Double meanings; unknown, artificial, unsupported jumps and other
substantive actions outside selected treatments are `other`, not `none`. The compact
opening-partnership auction remains a derived matching view; physical Passes and the
actual opposing calls remain in the authoritative `Call[]`.

`OvercallRules` serves direct overcalling, balancing, overcaller rebids, sandwich
overcalling and sandwich overcaller rebids. `AdvanceRules` serves both advance stages;
existing opener and responder rebid stages retain their topical rule arrays. A sandwich
advancer's relevant natural support suit comes from partner's physical +3 call rather
than +1; NT, Double and unclassified interventions provide no natural support suit.

### Initial sandwich competition after a natural one-level new-suit response

This treatment covers 1C–Pass–1D/1H/1S, 1D–Pass–1H/1S, and 1H–Pass–1S. Responder
normally promises four or more cards in the named suit and 6+ HCP, with no universal
maximum. Both opposing suits have been named, even when the convenient minor opening may be short. Suit
intervention must be the cheapest legal nonjump bid in one of the two unbid suits.
It is natural and nonforcing. Requirements use actual HCP, not total points.

| Sandwich call | Requirements |
| --- | --- |
| Economical one-level suit | 10+ HCP, good five-card or longer suit |
| Economical two-level suit | 11+ HCP with good six or more cards, or 14+ HCP with an exceptional five-card suit |
| Takeout Double | 12+ HCP, at least four cards in each of the two unbid suits |
| Natural 1NT | Balanced 16–18 HCP, basic stoppers in both opposing suits |
| Pass | At most 17 HCP and no qualifying constructive action |
| Scope boundary | 18+ HCP without a qualifying constructive action |

Good suit quality is two of A/K/Q or three of A/K/Q/J/10; exceptional five requires
three of A/K/Q/J including two of A/K/Q. Six-card suits still need good honors.
There is no universal constructive HCP ceiling, seven-HCP exception, strong
shape-breaking Double, or special weaker passed-hand NT overcall. A basic stopper is
A, Kx, Qxx or Jxxx. The 16–18 sandwich range is independent of the opening NT setting.
Jump overcalls, artificial cuebids and unusual NT are outside this treatment.

Qualifying natural bids and shape-promising Doubles remain independent alternatives;
there is no priority rank or candidate-order preference. A good long major makes a
natural overcall descriptive, while Double may locate an unbid major instead of
committing to a long minor. The actual evidence drives that guidance. Pass is a
fallback suppressed when constructive competition qualifies; conservative Pass may
still be sensible in judgment situations not modeled. Takeout Double publicly asks
partner to act when the opponents Pass; it is not an automatic penalty Double.
A hand that did not qualify for its actual call still conveyed that call's public meaning.

The economical suit calculation is shared by direct and sandwich natural overcalls;
the differing hand-qualification policies remain separate. The shared natural NT
check applies the appropriate HCP range and stopper requirements. Evidence retains
actual honor quality, HCP, both stoppers or both unbid-suit lengths as appropriate.
The initial sandwich rules are in `OvercallRules`; selected continuations use the existing topical arrays.
All initial sandwich Pass rules declare the `CallOrScopeBoundary` fallback policy. Cross-rule
evaluation suppresses qualifying fallback Pass candidates if any constructive candidate or judgment
boundary qualifies. A surviving concrete candidate then suppresses the scope boundary. Neither rule
declaration order nor candidate order affects this decision. Other fallback Pass rules declare
`Call` if only a qualifying non-Pass candidate can suppress them; intentional Pass rules omit the
property. Specialized NT response suppression remains separate.

### Initial sandwich competition after a natural 1NT response

All four openings. 1m–1NT natural balanced nonforcing 6–10 HCP, no four-card major. 1M–1NT Standard 6–10, 2/1 semi-forcing 6–12, forcing unpassed responder or passed-hand nonforcing as configured; may conceal three-card major limit-raise route. Do not infer universal balance or deny support. Immediate forcing-1NT obligation interrupted by substantive West action.

An economical two-level natural overcall in an unbid suit requires 0–2 cards in opener's suit:

| Length | HCP | Quality |
| --- | ---: | --- |
| 5 | 14+ | Exceptional five |
| 6 | 12+ | Good |
| 7 | 11+ | Good |
| 8+ | 10+ | Good |

Instruction normally favors good six or exceptionally strong five, with hand/auction judgment (Karen Walker https://kwbridge.com/sandwich.htm; Robert Todd two-level simple overcalls; Oren Lidor https://news.bridgebase.com/2022/12/28/overcalls/). The 14 actual HCP floor is an additional reliably evaluated BiddyBop constraint, not an instructional consensus minimum. Natural suit publicly promises at least five, not six.

Takeout Double of opener suit over responder's 1NT: 13+ actual HCP, 0–2 opener suit, 3+ each of three unbid suits, 4+ at least one unbid major (other major after major opening). Not penalty of 1NT or DONT. No three-card opener-suit or strong shape-breaking exception; acknowledge experienced judgment occasionally permits three. Both natural and Double may qualify; strong six-card major favors natural, strong minor with four-card unbid major makes Double attractive. Reference ACBL Unit 390 https://www.acblunit390.org/Simon/dbl.htm for selected takeout meaning.

Fallback Pass qualifies through 17 HCP when no constructive call qualifies. A nonconforming hand with 18+ HCP receives a scope boundary.

### Initial sandwich competition after a natural simple raise

Public minimum opposing fit: 1C–2C 8 (3+5); 1D–2D 7 (3+4), normally eight or more; 1M–2M 8 (5+3). Minor raises 6–10 HCP, majors 6–10 shortage points.

| Entry | Good 6+ at two | Good five at two | Good 6+ at three |
| --- | --- | --- | --- |
| 1C–P–2C | 2D/H/S: 10+ | 11+ | None |
| 1D–P–2D | 2H/S: 11+ | 12+ | 3C: 13+ with 0–1 D, 14+ with 2 D |
| 1H–P–2H | 2S: 10+ | 11+ | 3C/D: 12+ with 0–1 H, 13+ with 2 H |
| 1S–P–2S | None | None | 3C/D/H: 13+ with 0–1 S, 14+ with 2 S |

Five-card two-level bids additionally require A or K and 0–2 opener suit. Six-card or longer two-level bids require the existing good-suit test without additional opener-suit shortness requirement. Three-level bids require good 6+ and 0–2 opener suit with the table's shortness-dependent HCP floor. Offensive suitability, concentrated honors and shortness are instructional guidance, not additional subjective predicates or a playing-trick evaluator. No five-card three-level positive treatment. This treatment is slightly more conservative than some OBAR instructors, who compete lighter based on playing strength and judgment; these are not universal HCP requirements (Larry Cohen https://news.bridgebase.com/2024/05/17/balancing-comfort-zone-by-larry-cohen/; Todd https://www.advinbridge.com/this-week-in-bridge/381).

Takeout Double: 0–2 opener suit, 3+ each of three unbid suits, 4+ unbid major; actual HCP:

| Entry | 0–1 opener suit | 2 opener suit |
| --- | ---: | ---: |
| 1C–P–2C | 12+ | 12+ |
| 1D–P–2D | 13+ | 14+ |
| 1H–P–2H | 12+ | 13+ |
| 1S–P–2S | 13+ | 14+ |

Actual legal takeout cost: after clubs all at two, hearts may force minors to three, spades all at three. Seven-card diamond minimum is not a maximum. No shape-breaking strong Double. Overlap example 12 HCP KQ975/4/AJ86/Q94 after 1H–P–2H qualifies 2S and Double; retain both. Eight HCP AKJ95/64/862/973 does not qualify and Pass supported.

Fallback Pass qualifies through 17 HCP unless constructive competition or a judgment boundary applies. The scope boundary covers 18+ HCP or an exceptional five-card suit at an economical three level with the applicable strength and shortness but insufficient suit length. Constructive action suppresses both fallback Pass and boundary; otherwise the exceptional-hand boundary takes precedence over Pass.

### Initial sandwich competition after a natural nonjump two-level new-suit response

| Entry | Cheapest unbid natural suits |
| --- | --- |
| 1D–P–2C | 2H, 2S |
| 1H–P–2C | 2D, 2S |
| 1H–P–2D | 3C, 2S |
| 1S–P–2C | 2D, 2H |
| 1S–P–2D | 3C, 2H |
| 1S–P–2H | 3C, 3D |

Standard: normally 11+ HCP, one-round force, not GF. 1S–2H normally shows five cards; other natural two-level responses, including 1D–2C, normally show four, but newSuitThenRaise can use a three-card minor fallback; do not infer stronger public promise or private intended GF. 2/1 with unpassed responder: normally 13+ HCP and established GF, including 1D–2C under app agreement. Later West interference does not cancel prior GF. Standard immediate force may be interrupted.

Standard natural intervention: economical two-level good 6+ with 13+ HCP or exceptional five with 16+ HCP; economical three-level good 6+ with 15+ HCP. Objective honor test; no additional subjective playing-strength evaluator. No positive Double, NT or established-GF natural intervention. Greater strength is appropriate against two opponents showing values. Ordinary fallback Pass and exceptional-hand boundaries are described below.

### Initial sandwich competition after higher responses

| Response | Public meaning | Selected West positive intervention |
| --- | --- | --- |
| 1m–3m | 11–12 HCP, 5+ C or 4+ D limit raise | Good 6+, 15+ HCP at economical three |
| 1M–3M | 11–12 shortage points, 4+ support; existing exceptional 13-point/6+ fit path | Same |
| 1m–2NT | Natural balanced 11–12 HCP, no four-card major, invitation | Same |
| Weak single jump shift | Natural 4–7 HCP, 6+ suit, nonforcing | Good 6+, 12+ HCP at two or 15+ at three |
| Strong single jump shift | Natural 17+ HCP good 5+, GF | Pass/boundary |
| 1M–2NT Jacoby | Artificial 13+ shortage points, 4+ support, GF | Pass/boundary |
| Enabled double-jump splinter | Artificial 13–15 shortage points, 4+ support, bid suit short, GF | Pass/boundary |
| 1m–3NT | Natural balanced 13–15 HCP game placement | Pass/boundary |
| 1M–3NT | Natural 13–15 HCP very flat, exactly three major support | Pass/boundary |
| 1M–4M | Weak preemptive game raise, 5+ support, under 10 shortage points, not GF | Pass/boundary |

Use objective good-suit test, no separate playing-strength evaluator. No positive Double, NT or four-/five-level competitive rules. 1C–3C leaves 3D/H/S; 1D–3D leaves 3H/S but clubs at four; 1H–3H leaves 3S only at three; 1S–3S no three-level intervention. Determine true jump distance rather than nominal response level (1D–2H leaves 2S; 1S–3D leaves 3H). Natural minor 2NT and artificial Jacoby 2NT differ; splinter denomination is short, not long. Prior GF after Jacoby/splinter/strong shift persists after intervention; natural game placement and artificial later Jacoby 3NT differ. Direct Blackwood is a known artificial, forcing but unsupported response, and always receives a scope boundary. Unknown or ambiguous public meanings remain unjudged, not fallback Pass.

For known two-level new-suit and selected higher responses, ordinary fallback Pass has no fixed HCP maximum. Without a qualifying constructive call, the following objective indicators identify an exceptional hand requiring judgment:

- At an economical two level, a good six-card or longer suit with 13+ HCP or exceptional five with 16+ HCP (including against a game force or when five cards fall short of the weak-jump-shift treatment).
- At an economical three level, good six or longer or exceptional five with 15+ HCP.
- When the cheapest legal call in a naturally unbid suit is at four or higher, good six or longer with 15+ HCP.
- Concentrated defensive/lead-direction values: 13+ HCP and five or more cards meeting the exceptional honor standard in an opposing naturally named suit. A splinter's short suit does not count as a named natural suit.

These are teaching-scope indicators, not positive penalty, lead-directing, sacrifice or advanced overcall recommendations. A qualifying constructive bid takes precedence over a judgment boundary and fallback Pass. With no qualifying bid or boundary, Pass is supported.

### Opener rebids after sandwich interference following a natural one-level new-suit response

After a modeled natural suit overcall, takeout Double or natural 1NT by the sandwich
opponent, the original one-round force is interrupted. Opener may Pass. Responder's
public promise is unchanged. Passing over Double leaves responder's one-level contract
doubled; it does not end the auction or accept an undoubled contract.

| Opener rebid | Selected requirements and meaning |
| --- | --- |
| Raise responder to two | 4+ support, 12–16 total points with shortage, nonforcing |
| Voluntary raise to three | 4+ support, 17–18 total points with shortage, invitational |
| Major game raise | 4+ support, 19–21 total points with shortage, signoff |
| Economical repeat at two | 6+ opening suit, 12–16 total points with length, nonforcing |
| Voluntary repeat at three | 6+ opening suit, 17–18 total points with length, invitational; two must remain legal |
| Displaced economical minor repeat at three | Good 6+ minor, 16–18 total points with length, competitive nonforcing |
| Unchanged economical second suit | Existing natural 12–18 total points with length and 4+ second suit; the major-opening treatment requires 5+ first suit |
| Genuine reverse | Original reverse still legal; 17–21 total points with length, 5+ first suit longer than 4+ second; new one-round force |
| Natural 1NT | Balanced 12–14 HCP, fewer than four responder cards, required stoppers; no available one-level four-card second suit after a minor opening |
| Natural 2NT | Balanced 18–19 HCP, fewer than four responder cards, required stoppers, invitational |
| Selected game in opener's own major | Existing seven-card, 19–21 total points with length treatment |

Do not automatically promote a blocked bid. All selected Family A interventions leave
an economical two-level responder-suit raise available. A displaced three-level minor
repeat is not an invitation; the public promise is six or more cards, so two cards in
partner's hand establish an eight-card fit but do not alone justify a raise. The ordinary
five-card forcing fallback remains restricted to its original quiet context. Experienced
players sometimes repeat a good five-card suit in competition, outside the positive treatment.
An unchanged natural second suit or genuine reverse cannot name the opponent's naturally
bid suit. Calculate the original descriptive level and reverse from opener's and responder's
calls, then enforce actual legal availability; a displaced second suit does not become a reverse.
A genuine reverse creates a new one-round force; a subsequent opposing Pass preserves it.

For natural NT, require a basic stopper in the actual natural overcall suit; after the
sandwich takeout Double, require stoppers in both implied unbid suits. These implied suits
are distinct from naturally named suits. Stoppers and hand requirements do not determine
public call meaning. Following a natural sandwich 1NT overcall, retain economical six-card
repeats, qualifying responder raises and selected major games; no ordinary second suit,
reverse, invitational opening-suit jump repeat or routine competitive NT rebid is taught there.
No specialized opener support Double/Redouble, cuebid, jump shift or splinter continuation.

With no qualifying constructive description, support minimum Pass with 12–16 total points
(using shortage with four-card responder support, length otherwise); extra values of 17+
without a qualifying action reach the judgment boundary. A qualifying constructive call
suppresses the fallback Pass and scope boundary based on evaluated results, without requiring
rule IDs or duplicating the hand tests. Do not suppress independent Passes in other opener
contexts. Unsupported sandwich interventions remain isolated. Shared natural declarations
explicitly accept the reviewed interference classifications; the same auction-only refiners
and public filters distinguish natural second suits, voluntary jumps and blocked bids. The
physical fourth-seat call is recorded in opener's one-level new-suit evidence for the changed
forcing, competitive meaning and rejected-call explanations.

### Remaining opener rebids after sandwich interference

Retain responder's original public meaning. Substantive intervention interrupts an ordinary
one-round force, not the prior promise of game-going strength.  Rules for uncontested rebids may
also apply in competition only where the original call remains legal and its shape, strength
and forcing meaning survive.
Do not elevate a blocked economical rebid into a jump, reverse, invitation or game try.

**Natural 1NT response.** Economical repeats require six cards and 12–16 length points;
voluntary jump repeats require six and 17–18. An unchanged lower-ranking second suit
requires five or more in the first suit, four or more in the second and 12–18 length points.
A genuine reverse requires 17–21 length points and a longer first suit, and starts a new
one-round force. Retain the seven-card, 19–21 length-point major game. Natural 2NT shows
18–19 HCP and balanced or semi-balanced shape; minor-opening 3NT shows 20–21 HCP and
semi-balanced (not strictly balanced) shape and the shared NT protection assessment. Both require the actual opposing suit stopped;
no invented NT escape after Double. Minimum fallback Pass uses 12–16 length points, with
17+ without a qualifying rebid reaching a judgment boundary. A forcing 1NT does not require
a manufactured minor after intervention. No displaced minor repeat merely because the two
level is blocked.

**Natural simple raise.** Competitive 3M requires six trumps and 12–16 shortage points;
3m requires 12–16 length points and a guaranteed nine-card fit (four clubs or five diamonds
opposite responder's five clubs or four diamonds, respectively). These competitive raises
are nonforcing, not invitations. Retain game in the agreed major with 19+ shortage points,
or in the agreed minor with the natural simple-raise game requirements (16–21 HCP,
21+ shortage points, nine guaranteed trumps and a singleton or void).  Minor-opening
3NT uses the ordinary minor-raise NT requirements, 19+ length points, at most 21 HCP
and a stopper in the actual natural opposing suit; no long-minor exception.  Minimum fallback
Pass uses 12–16 points in the corresponding valuation; 17+ with no action requires judgment.
No automatic game tries, special NT escape or Redouble. Pass over Double leaves the doubled
contract, subject to further bidding.

**Standard two-level new suit.** The original one-round force is interrupted. Preserve
ordinary support with 12–16 shortage points, using three cards for responder's five-card
heart suit after 1S–2H and four cards for other ordinary natural responses, including 1D–2C. Retain unchanged six-card major repeats (12–16 length points), nonreverse
second suits (12–18 length points), genuine reverses (17–21 length points, longer first suit)
and qualifying voluntary major jump repeats. Standard 1D–2C's normal five-card 2D repeat
and voluntary 3D jump are blocked by every modeled sandwich overcall in that auction;
do not enable those declarations or manufacture an alternative repeat. Natural 2NT (12–14 HCP,
or 12–15 specifically after 1D–2C with the 16–18 opening NT agreement) and 3NT (18–19 HCP)
require balanced shape and an actual opposing-suit stopper. Retain
independently qualifying game placements. Minimum fallback Pass uses 12–16 appropriately
valued points and extra values without an action reach a boundary.

**Established game force.** 2/1 and strong jump shifts preserve their prior game force.
Initial sandwich interference against these responses is not positively modeled. Nonetheless,
following a physical Double or economical unbid side-suit contract through three, permit
unchanged, independently qualifying natural shape-first support, repeats and second-suit
rebids. Do not assign an unsupported intervention a natural public meaning; conservatively
exclude its printed suit from natural second-suit candidates. No invented NT stopper or
ordinary below-game signoff Pass. The existing 1D–2C game-forcing diamond repeat can still
show five diamonds after Double. After Jacoby 2NT and splinters retain only qualifying natural
major-game placement in the reviewed interference contexts; do not promote artificial
shortness or control replies. Otherwise explain the prior game force and judgment boundary,
without claiming that competitive defending is prohibited. Unknown public response meanings
remain unjudged.

**Natural invitations and higher responses.** Keep existing game-acceptance ranges: major
limit raise 13+ shortage points; minor limit raise 3NT with 14+ length points, at most 21 HCP,
the ordinary minor-raise NT requirements and an actual opposing stopper (no long-minor
exception); minor game with 13–21 HCP, 18+ shortage points, nine guaranteed trumps and
a singleton or void.  Natural invitational minor 2NT
acceptance is 3NT with 13–21 HCP, balanced or semi-balanced shape, the actual opposing stopper,
and the natural NT invitation protection assessment above.  Responder's earlier 2NT does not
promise a stopper in the subsequently introduced suit; the long-minor exception is not enabled.  The quiet
12–13 minimum invitation-decline range is competitive fallback only: a qualifying acceptance
suppresses Pass, and Pass leaves the opponent's contract. Stronger or unusually light hands
without selected acceptance receive judgment guidance. Weak jump shifts are nonforcing;
minimum fallback Pass uses 12–16 points (shortage if two-card support of the six-card suit,
length otherwise), 17+ without a selected action reaches a boundary. Competition following
natural game placement, preemptive game raises or recognized unsupported higher responses
such as Blackwood reaches a boundary rather than an automatic quiet signoff Pass.

The reviewed non-game-forcing sandwich opener Pass rules declare `CallOrScopeBoundary`;
their auction contexts still restrict their applicability. Positive calls suppress fallback Pass
and boundaries based on evaluated results; no independent signoffs elsewhere change. Record the physical interference and evaluated
requirements in the existing evidence/explanation pipeline, without using an earlier bidder's
private hand. prior force tracking remains unchanged.

### Sandwich advancer after a natural suit overcall

At physical +5, partner's reviewed natural sandwich suit overcall is nonforcing. Advancer
already passed directly over the opening; both opponents may have shown values. Use the
actual latest contract and the publicly natural suits in the opening, response, and opener's
second call, not a compact partnership auction or a private earlier hand. A physical Pass
is distinct from a publicly natural suit/NT rebid; an unsupported, ambiguous or artificial
opener action receives a scope boundary rather than an invented natural promise. The
`SandwichOpenerRebidKind` matcher interprets opener's second call through the shorter public
prefix. It is separate from the initial `SandwichResponseKind` and `SandwichInterference`.

| Original response | Opener action / economical raise | Requirements |
| --- | --- | --- |
| One-level new suit | Pass or natural rebid; two-level raise | 3+ support, 6–10 shortage points |
| One-level new suit or 1NT | Pass; three-level raise of two-level overcall | 3+ support, 7–10 shortage points |
| One-level new suit or 1NT | Natural rebid; cheapest raise at three | 4+ support with 6–10 shortage points or exactly three with 8–10 |
| Standard two-level new suit, natural invitation or weak jump shift | Pass; cheapest raise at three | 3+ support, 7–10 shortage points |
| Same | Natural rebid; cheapest raise at three | 4+ support, 7–10 shortage points |
| Simple raise | Pass or natural rebid; cheapest raise at three | 4+ support, 7–10 shortage points |

All raises are natural and nonforcing, not invitations or voluntary weak jump raises.
A simple raise of the opponents establishes a fit; require four trumps to guarantee at
least nine in our partnership. The public minimum length of West's natural overcall is
five in A/C and ordinary two-level B/D, six at three and after the selected higher
responses (E). Guaranteed fit is the acting hand's support plus this public minimum;
`guaranteedFitRequirement` records both lengths, combined minimum, required length and
outcome. A qualifying actual six-card overcall need not publicly promise six if its
agreement allows five. Do not infer partner's actual holding. Experienced players may
compete lighter or defend depending on vulnerability and judgment.

After the original one-level new-suit or natural 1NT response, an independent natural
new-suit advance at the cheapest one or two requires 10+ HCP and a good six-card-or-longer
suit, different from partner's and all opposing naturally named suits. It is nonforcing,
unlike the selected direct two-level new-suit advance. An independent three-level new
suit stays at a judgment boundary; its proposed 12-HCP good-six requirement cannot
follow a qualifying initial direct Pass under our rules. Do not promote blocked bids.
After a one-level sandwich overcall in A, natural 1NT requires 8–11 HCP, balanced shape
and basic stoppers in both opposing suits. Retain a qualifying raise as an independent
alternative and explain the fit preference. In C, natural 3NT game requires balanced
14–17 HCP and stoppers in all opposing naturally named suits; a valid complete deal
with an eight-card overcall, long-heart minimum opener and six-HCP responder illustrates
this relatively rare treatment. A later natural second suit also needs stopping for NT.
No routine NT invitations, independent side suits in B/D/E, strong-support cuebids,
responsive Doubles, voluntary jump raises or automatic four-level raises.

Fallback Pass has no fixed HCP cap. Without a qualifying constructive action, the
judgment boundary covers 3+ support and 11+ shortage points; sound otherwise applicable
fit support displaced to four or higher; a good six-card-or-longer unbid side suit with
10+ HCP at the original one/two-level cost or 12+ at three or higher; or balanced stopped
NT values at least 12 HCP opposite a one-level overcall or 11 opposite a two/three-level
overcall. A blocked two-level side-suit action may also warrant judgment; do not promote
it. These are scope indicators, not extra bids. A qualifying constructive action suppresses
both the fallback Pass and judgment boundary; otherwise the boundary takes precedence over
Pass. Suppression here is specific to natural sandwich suit advances; outstanding takeout Doubles
and quiet natural NT conventions have distinct obligations. Public call interpretation does not use the evaluated
hand, and no direct rule, forcing meaning, or suppression changes.

### Sandwich advancer after a takeout Double

At physical +5, after an initial natural one-level new suit, natural 1NT or natural
simple raise, interpret partner's takeout Double from the public auction. Responder's
actual contract is doubled, not necessarily opener's. After a one-level new suit (A),
partner promises at least four cards in each of the two unbid suits. After 1NT (C)
or a simple raise (D), partner promises three in all three unbid suits and four in
at least one unbid major. After a major opening the other major specifically promises
four; after a minor opening neither individual major necessarily promises four.
Use these public minima, never the doubler's private cards.

If opener actually Passes, advancer normally must respond even with zero HCP. Choose
a cheapest legal unbid suit with four or more cards; allow a three-card suit only when
no four-card unbid suit exists. A cheapest three-level bid after a two-level raise is
compulsory, not a jump. In A/C a single-jump invitation requires 9–11 length points,
8+ actual HCP and a guaranteed eight-card fit. Prefer a major when suit lengths are
comparable, retaining independently qualifying alternatives. Independently evaluate
the economical minimum (0–11 length points), then explicitly suppress it when any
invitation qualifies. This preserves the compulsory minimum when the HCP or fit test
fails. D has no modeled invitational jump; an economical advance with up to 11 length
points remains appropriate within this teaching treatment. A strong hand (12+ length
points), extraordinary absence of a three-card unbid suit, or penalty conversion needs
judgment; there is no ordinary Pass rule while the Double remains outstanding.

A reviewed natural opener rebid displaces the Double. An economical one-/two-level
natural free bid requires 6–10 length points and a guaranteed eight-card fit in a
still-unbid suit. No jump or automatic three-level free advance. D uses this same
calculation only if a reviewed economical action is available; the supported substantive
opener rebids over a simple raise generally leave no such action. With no qualifying
constructive free advance, ordinary fallback Pass is available unless 11+ length points
or an otherwise qualifying fit displaced beyond two indicates a judgment boundary.
A constructive free advance or minimum/jump response is nonforcing. Pass remains a
real-world judgment option after interference. Unsupported/artificial/ambiguous opener
actions have a separate scope boundary rather than an invented natural meaning.

The familiar compulsory response, invitational jump and constructive free bid are
established bridge instruction (e.g. Larry Cohen, [Takeout Doubles](https://www.larryco.com/bridge-articles/takeout-doubles-774),
and Karen Walker, [Overcalls and Takeout Doubles](https://kwbridge.com/comp.htm)).
The exact length-point valuation, HCP floor, guaranteed fit and restricted level/strength
boundaries are selected teaching constraints, not universal requirements. Playing strength,
suit quality and vulnerability can justify different choices. Do not teach a new strong-doubler,
responsive-Double or penalty-conversion system here.

Direct and sandwich takeout advances share the suit selection and context calculations.
The public-only calculation selects economical or single-jump calls without applying
private shape or strength checks; a later doubler cannot infer the actual strength or
four-card length of a compulsory minimum. The direct cuebid, NT and major-game
advances remain direct-only, including their existing weak-two and strong off-shape
doubler caveats. Suppression uses evaluated candidates, not declaration order. Preserve
prior force interpretation and direct/weak-two/DONT behavior.

### Responder rebids after sandwich interference

At physical +6, distinguish opener's actual Pass or reviewed natural rebid and
advancer's physical Pass, publicly natural suit/NT advance or unsupported action.
A rule for an uncontested responder rebid may also apply after sandwich interference only when
opener's public meaning, the original response's forcing status, the natural descriptive level
and advancer's subsequent Pass satisfy its constraints.
`responderRebidAfterSandwich` explicitly allows that competitive context; the
`getUncontestedThreeCallContinuation` remains strictly uncontested. `getSandwichOpenerRebidKind`
and `getSandwichAdvancerCallKind` interpret strictly shorter public prefixes, without
access to earlier hands. Repeated prior continuation classifications are cached
for the lifetime of the evaluation context against the auction and agreement snapshot.
A naturally bid opposing suit is not a natural new-suit candidate. A competitive NT
candidate must also satisfy the basic stopper test in each actually named natural
opposing suit; a printed artificial suit or suit merely implied by Double is not
such a stopper requirement. Stoppers and other hand constraints do not define public meaning.

After a natural one-level new-suit response:

- If opener's ordinary four-card raise to 2M stands, the existing 6–10 shortage-point
  Pass, 11–12 invitation and 13–16 game treatments apply. A genuine 17–18-point
  jump raise retains the existing 6–7 decline and 8–14 game acceptance. An opponent's
  natural advance displacing 2M changes the cheapest 3M to a competitive nonforcing
  action: require 8–12 shortage points and five or more cards opposite opener's
  four-card minimum (guaranteed nine trumps). No extra HCP or honor test.
- After 1C–1D and opener's reviewed four-card 2D raise, advancer Pass allows 6–10
  shortage-point Pass, 11–12 shortage-point 3D invitation, balanced 11–12 HCP 2NT
  invitation and balanced 13–16 HCP 3NT when the natural opposing suit is stopped.
  Suit and NT alternatives qualify independently. Displaced invitations and minor
  game decisions remain judgment-heavy rather than automatically promoting the bid.
- A reviewed competitive six-card minor repeat can be accepted with two cards in
  support: eight trumps are guaranteed. Quiet five-card fallback repeats retain the
  existing three-card support test. A competitive 3m is not a voluntary jump repeat;
  a known eight-card fit does not justify an automatic raise to four.  Natural second-suit, repeat
  and NT continuations apply only at compatible legal levels.
- If opener actually Passes, no additional support or strength has been promised.
  With 6–10 length points an ordinary fallback Pass is available when no qualifying
  action competes. A cheapest two-level repeat of responder's original good six-card
  or longer suit needs 8–12 length points and the existing good-suit honor check.
  Strong hands and otherwise qualifying repeats displaced beyond two receive judgment
  guidance. A compulsory takeout advance may be made with zero HCP; do not infer
  constructive strength. If both subsequent players Pass an outstanding Double,
  the penalty-conversion decision is unjudged rather than an ordinary signoff.

After a natural 1NT response, the private three-card major limit-raise route can
complete at the cheapest competitive 2M or 3M with exactly three cards and 11–12
shortage points; after 1H, four spades should have been shown first. It is nonforcing,
not a voluntary quiet invitation. Do not infer this support publicly from 1NT or
accept incidental two-card support under this rule. Reviewed competitive economical
second suits promise four cards even when forcing 1NT is selected; quiet manufactured
minor exceptions remain confined to the uncontested treatment. Independently compatible
natural continuations remain available. A reverse with an uninterrupted new force
or a genuine strong NT invitation retains its own treatment.

After a natural simple major raise, minimum 6–10 shortage points and three-card
support allow Pass when opener's competitive 3M stands. If opener and advancer both
Pass, the cheapest 3M requires four or more support cards (guaranteed nine opposite
opener's five) and 8–10 shortage points. An ordinary minimum fallback Pass is suppressed
by a qualifying competitive action, and a displaced qualifying action receives a
boundary rather than automatic promotion. No new minor competition ladder is supplied.

For Standard two-level responses, selected natural signoffs and game placements
retain compatible existing strength and fit predicates. For natural invitations,
ordinary invitation values can Pass after opener accepts and places a natural game.
Other selected minimum responses can Pass after opener Passes, but neither an
unsupported continuation nor a stronger hand creates a default Pass. A public 2/1,
strong jump shift, Jacoby 2NT or splinter game force survives competition as a prior
commitment; compatible natural game placements and forcing descriptions may still apply,
never an ordinary below-game signoff. A genuine reverse creates a new one-round force
when advancer Passes; a substantive advance interrupts that immediate force. Reopening
Doubles, ambiguous/artificial actions and other unmodeled competitive decisions remain
outside positive coverage. No general +8 system is implied.

The exact nine-trump and strength cutoffs are selected teaching treatments, not
universal competitive bidding laws. Explain in positive and rejected guidance that
working honors, suit quality, vulnerability and auction judgment can justify different
choices, including competing on eight trumps. Preserve voluntary invitation meanings
and ordinary agreement ranges without introducing a new preference ranking. Use
`guaranteedFitRequirement` and existing responder-rebid evidence and explanations;
no private earlier hand determines the public promise or the guaranteed fit.

### Natural suit and takeout Double sandwich overcaller rebids

At physical +7, use the public interpretation of opener's rebid, advancer's action
and responder's actual second call. `getSandwichOpenerRebidKind`,
`getSandwichAdvancerCallKind` and `getSandwichResponderRebidKind` use the existing
shorter-prefix classifier and its public context cache. A physical Pass is distinct
from a natural suit/NT contract; an unsupported, ambiguous or artificial action does
not acquire a natural meaning. The latest actual contract determines legal economy,
while advancer's jump is measured against the contract before advancer acted.

After a natural one-level new-suit response and partner's raise of our major:

| Overcaller rebid | Selected requirements and meaning |
| --- | --- |
| Competitive 3M after responder competes | Cheapest legal 3M, 6+ trumps opposite partner's 3+ (guaranteed nine), 12+ shortage points; nonforcing, not invitational |
| Voluntary 3M after responder Passes | Original one-level overcall, undisturbed 2M raise, 14–15 HCP and 5+ trumps; invitation |
| Major game after responder Passes | 16+ HCP and 6+ trumps; natural game placement, not outbidding the opponents at four |

No additional honor/HCP test or upper strength cap on the competitive 3M. The
nine-card fit and 12-shortage-point threshold are selected teaching constraints;
experienced players may compete with eight trumps or shade strength according to
working honors, distribution, vulnerability and the auction. Do not promote blocked
competition to four, invent a sacrifice treatment, or interpret a competitive 3M as
a voluntary invitation.

After a natural independent new-suit advance in A/C, partner's six-card-or-longer
suit is nonforcing at either one or two. Support economically through three with
13+ HCP and three or more cards (guaranteed nine); otherwise, with fewer than three
cards in partner's suit, repeat the original good six-card-or-longer overcall with
14+ HCP, economically through three. The direct nonforcing strength thresholds are
retained, but no direct forcing-new-suit obligations, routine third suits, or NT
escapes are introduced. After a natural 1NT advance (balanced 8–11 HCP and all
opposing naturally shown suits stopped) and responder Pass, invite with 15–16 HCP
and the shared NT protection assessment in 2NT. A full deal validates this invitation; no separate 17+ HCP 3NT ladder is
added without a reachable reviewed setup. An undisturbed natural 3NT advance in C
can be accepted with ordinary values, even with a very long overcall suit.

Ordinary nonforcing Pass is a selected fallback, not a general judgment engine:

| Public advance | Ordinary Pass ceiling |
| --- | --- |
| A raise of one-level / two-level overcall | 13 / 15 HCP |
| C/D natural support | 15 HCP |
| B/E natural support | 17 HCP |
| Independent new suit | 12 HCP |
| Natural 1NT / undisturbed 3NT | 14 / 17 HCP |
| Compulsory economical takeout advance | 15 shortage points |
| Invitational jump or constructive free takeout advance | 16 shortage points |
| Advancer actually Passes | 17 HCP, if the Double is not outstanding |

A compulsory advance can contain zero HCP and may be a cheapest three-level bid;
its public length minimum is only three. An invitational jump and a constructive
free advance have their own public strength and guaranteed-fit requirements. They
are not forced continuations. No positive strong-doubler, game acceptance after
Double, responsive Double, cuebid, penalty conversion, or later sacrifice system.
When advancer Passes, the later Pass normally defends the opposing contract, rather
than accepting an advance; an attempted penalty conversion remains at the judgment
boundary. If a qualifying competitive action is displaced above three, or the hand
exceeds the applicable Pass range without an independently qualifying action, explain
that further judgment is needed. Exact ceilings are BiddyBop instructional limits,
not universal restrictions on sensible Passes.

Retain the existing direct context calculations and evidence, whose forcing and
shape assumptions differ. The concise sandwich context and rule calculations share
legal economy, suit quality and `guaranteedFitRequirement`; `requirements` records
the actual evaluated tests. The explicit fallback Pass is suppressed by a qualifying
constructive call, and any concrete call suppresses the residual scope boundary.
Unsupported actions have no positive match. Neither rule order nor private earlier
hands determine the decision.

### Advancing a natural sandwich 1NT overcall

After a natural one-level suit opening, actual Pass, natural one-level new-suit
response, reviewed natural sandwich 1NT and opener's actual Pass, East uses the
shared `NaturalOneNtPartnerCallRules`. Partner promises balanced 16–18 HCP with
stoppers in both opposing suits; the advance thresholds always use 16–18,
independent of the opening range and DONT. Direct 1NT overcall advances retain
their existing opening-response range treatment. No separate NT rule collection.

| Advance | Selected requirement/meaning |
| --- | --- |
| Pass | 0–6 HCP without a preferable suit route; balance not required |
| Stayman 2C | 7+ HCP and a qualifying four-card major; artificial one-round force |
| Jacoby 2D/2H | 5+ cards in target major, no HCP floor; artificial one-round force |
| Natural 2H/2S | Jacoby off, 0–6 HCP, 5+ cards; signoff |
| 2NT | 7–8 HCP, balanced (or both Stayman and Jacoby off); natural invitation |
| 3C/3D | 7–8 HCP, 6+ cards with two of A/K/Q; natural invitation |
| 3NT | 9–14 HCP, balanced; natural game placement |
| Natural 3H/3S | Jacoby off, 9+ HCP, 5+ cards; game forcing |
| Texas 4D/4H or natural 4H/4S | 9–14 HCP, 6+ target major and at most three in other major; Texas is artificial game forcing, natural game is a signoff |

Retain existing shared convention preferences: with 5+ cards in both majors,
weak hands may choose either transfer; invitational 7–8 starts with hearts and
game-going 9+ starts with spades. When a qualifying four-card other major makes
Stayman appropriate, explore that fit first. Game-only long-major hands use Texas
or natural game rather than the ordinary lower transfer. These are first-call
preferences, not a new general subsequent-rebid system. Shared specialized slam
response meanings remain available in principle; do not extend their continuations
or create impossible setup deals merely for coverage. A forcing quantitative 5NT
is not game placement.

The matcher uses the physical +5 turn, reviewed public sandwich interference and
opener's actual Pass. Further opener action reaches a competitive judgment boundary,
not the ordinary systems-on family, a direct-overcall interference family or automatic
Pass. A game-going unbalanced hand with a good six-card minor and no four-card major
reaches the existing long-minor judgment boundary (9–14 HCP); its direct-advance
exclusion remains. The shared natural invitations have public derivations independent
of private shape and strength, and natural contract categories are explicit; forcing
conventions retain their artificial categories. A known invitation is not a force.

The context-aware `oneNtResponseHcpShift` supplies actual ranges to declarative and
executable qualification and the two-major transfer preference. The shared quiet
natural 1NT matcher applies that preference after an opening, a direct natural 1NT
overcall, or a natural sandwich 1NT overcall. For openings and direct overcalls,
weak hands retain either transfer; the heart transfer is preferred with 8–9 HCP
(7–8 under 16–18), and the spade transfer with 10+ HCP (9+ under 16–18).
The 2NT-opening preference is unchanged. Sandwich-only evidence records the
16–18 promise for positive and rejected-call guidance. State that promise and the
applicable range rather than the unrelated opening setting. In the supported-call
summary, use the evaluated HCP requirement for range-bearing titles of shared
natural 1NT rules, not the default range embedded in their static title. These selected point
cutoffs are ordinary teaching ranges; working honors, shape and tricks matter in
practice. No change to stage routing or DONT.

### Rebidding after a natural sandwich 1NT overcall

West's physical +7 rebid uses the following selected replies after a reviewed natural
sandwich 1NT, North's actual Pass, East's advance and South's actual Pass. The original
16–18 HCP promise is independent of the opening range and DONT.

| East's advance | West's selected reply |
| --- | --- |
| Stayman 2C | 2D with neither four-card major, 2H with four or more hearts (including both majors), otherwise 2S |
| Jacoby 2D/2H | Compulsory 2H/2S; no superaccept |
| Natural 2NT | Pass with 16, either Pass or 3NT with 17, 3NT with 18 HCP |
| Natural 3C/3D invitation | 3NT with a fitting A/K/Q; otherwise Pass |
| Natural 3H/3S with Jacoby off | 3NT with doubleton support, 4M with 3+ support |
| Texas 4D/4H | Compulsory 4H/4S, actual game placement |
| Natural 3NT or natural 2M/4M signoff with corresponding transfers off | Pass |

The 17-HCP invitation alternatives are independent qualifying calls, not a fallback
Pass. Natural minor invitations are nonforcing. Stayman and Jacoby requests force
one round; a reply fulfills that obligation without placing the contract. Further
advancer decisions after Stayman or Jacoby are beyond the modeled stages. Natural
3M with Jacoby off and Texas 4D requests force game; Texas 4H has reached game level
but still requires the transfer response.  The actual natural game or conventional Texas
completion fulfills the corresponding outstanding obligation. No general +8 onward
continuation, competitive NT convention, quantitative slam reply or specialized slam
continuation is taught here. Further opposing action or unsupported advances reach a
scope boundary, not an automatic Pass.

`naturalOneNtOvercallerRebid` matches selected shared Stayman, Jacoby, Texas and
minor-invitation replies. The direct branch retains its original diagnostic membership;
its quiet refiners still reject interrupted auctions. The sandwich branch requires
public `ntOvercall` classification and both actual intervening Passes. The shared
`getNaturalOneNtOvercallAdvance` then reads the opening-relative physical +3 (direct)
or +5 (sandwich) advance, not a compact auction. Separate sandwich 2NT invitation,
natural three-major game and signoff declarations reuse the existing calculations
while avoiding direct-specific range and slam treatments. Public reply derivations
for the selected sandwich meanings use only the auction and agreements; the previously
unreviewed direct Stayman/invitation meanings remain unchanged. The fixed-range
invitation evidence supplies the actual 16–18 HCP promise to both positive and rejected
explanations, not the unrelated 1NT opening setting. Existing prior force machinery
and the `gamePlacement` category handle completion without a separate force ledger.

## Responder after an opponent's natural suit overcall

For one-level suit openings, `AuctionContext.interference` classifies the first opponent's
call as none, a natural non-jump suit overcall, a jump suit overcall, takeout Double,
natural 1NT, or other. Omission of this context property intentionally leaves a rule
shareable. Existing weak Pass, economical single raises, and major preemptive game raises
remain shared. Other ordinary first responses use `interference: 'none'`, so original
2/1 forcing, natural jump shifts, limit jumps, and Jacoby 2NT cannot accidentally describe
competitive actions. Literal compact partnership-auction matching is unchanged.

After a *natural non-jump suit overcall*, responder rules offer:

- Informational negative Double with 6+ HCP over a one-level suit or 10+ HCP over a
  non-jump two-level suit, with explicit unbid-major holdings (at least four cards),
  or at least four cards in both unbid minors if neither unbid suit is a major. After
  `1m-(1H)`, use exactly four spades for this treatment; natural 1S needs five.
  The model is deliberately conservative and is not a substitute for partnership
  judgment; penalty doubles are never generated.
- Natural one-level new suit: 6+ HCP; usually five cards, but after `1m-(1D)` a
  four-card major is sufficient. Natural non-jump two-level new suit: 10+ HCP,
  five cards, forcing one round even under 2/1 agreements. Three-level *nonjump*
  new suit: 13+ HCP and five cards; game forcing. Candidate jumps are calculated
  from the actual intervening contract, not simply the original opening.
- Three-level *jump* raise: four-card support and fewer than 10 shortage-adjusted
  points, preemptive. A cuebid of the overcalled suit shows 11+ shortage-adjusted
  points and at least three-card major support or four-card minor support.
- Natural 1NT/2NT/3NT with balanced shape, A/Kx/Qxx/Jxxx stopper in the overcalled
  suit, and respective 6-10, 11-12, or 13-15 HCP bands. The same stopper
  approximation is reused by natural 1NT overcalls.

Responder's raises pushed above the two level by a *jump* preempt (e.g.,
`1H-(2S)-3H`) are treated separately below. Zero remaining candidate bids is not a rule to Pass.
These responder treatments rely on outside competitive-bidding teaching references;
they are not attributed to source pages 18-21, which address overcalls and advances.

## Responder after an opponent's takeout double

`getDirectInterference` identifies the opponent's first call after opener's suit bid.
The word *after* is deliberately specific: it does not classify balancing or later interference.
When that call is `Double` of a one-level suit opening, responder's rules include:

- Redouble with **10+ HCP**. This shows strength, without promising or denying support;
  opener is not compelled to rebid if opponents pass. The trainer does not model later
  penalty-double decisions or calculate a doubled/redoubled contract's score.
- Jordan **2NT** as an artificial limit-or-better support raise, requiring 10+ shortage-
  adjusted points and at least three-card major, four-card diamond, or five-card club
  support. These support thresholds and use over minor openings are explicit partnership
  choices. A qualifying Redouble remains a visible alternative; rank sets presentation,
  not exclusive selection. Support points include HCP plus appropriate shortage points,
  so a hand can qualify with fewer than 10 HCP. Jordan is independent of the uncontested
  Jacoby 2NT setting.
- Natural one-level new suit: four cards, 6+ HCP, forcing one round (possibly 10+ HCP).
  Natural *nonjump* two-level new suit: good six-card suit and 5-9 HCP, nonforcing.
- Jump shift: weak, six-card or longer suit and 4-7 HCP, independent of the uncontested
  weak/strong jump-shift setting. Jump raise to three: weak, 0-6 HCP, no more than nine
  support points, and four-card major/diamond or five-card club support.
- Natural 1NT with 6-9 HCP and strict balanced shape; no specific opposing-suit stopper
  is required because the opponent has doubled rather than bid a suit.

Unchanged weak Pass and ordinary simple raises continue to use shared responder rules. 


## Responder after an opponent's natural 1NT overcall

After `1m/M-(1NT)` where the opponent's overcall is natural, the chosen treatment is:

- An ordinary, nonforcing simple raise of opener's suit remains available with the existing
  support-length and shortage-adjusted 6-10 support-point criteria. Weak Pass rules remain shared.
- An economical new suit at the **two level** is natural, nonforcing, and requires a good six-card-
  or-longer suit and 5-9 HCP. The refiner measures the cheapest suit bid above the opponent's
  1NT, rather than partner's opening; it never treats opener's suit as a new suit. This conservative
  range intentionally leaves some strong hands unsupported rather than assigning them weak calls.
- A three-level jump raise of opener's suit is weak and preemptive: 0-6 HCP, no more than nine
  shortage-adjusted points, and four-card major/diamond or five-card club support. This is
  independent of uncontested invitational jump-raise agreements.
- The selected treatment assigns no Double over an opposing natural 1NT because that call is
  usually penalty-oriented, and assigns no natural or artificial 2NT without a partnership
  agreement. An otherwise eligible responder can therefore have no modeled action.


## Responder after an opponent's preemptive jump suit overcall

The selected first-round treatment covers natural two- and three-level jump suit overcalls
of a one-level suit opening, not four-level jumps. Bids are evaluated above the *actual*
opposing contract, so `1H-(2S)-3H` and `1S-(3H)-3S` are economical raises, not jump raises.

- A cheapest three-level raise is nonforcing with 8-10 shortage-adjusted support points;
  require 3+ major, 4+ diamond, or 5+ club support. Responder with 6-9 HCP may Pass
  when no such raise qualifies. This is an explicit limited rule; no general inferred
  Pass is enabled, and unsupported strong hands are not automatically treated as weak.
- New suits at their cheapest available level are natural: at the two level, 5+ cards
  and 10+ HCP, forcing one round; at the three level, 5+ cards and 13+ HCP, game forcing.
  The opponent's suit is reserved for an artificial cuebid, not a natural new-suit call.
- Negative Double is informational with 10+ HCP over a two-level jump or 12+ HCP over
  a three-level jump, requiring four cards in each unbid major (or each unbid minor
  if no major remains). This is a conservative subset, never a penalty treatment.
- After a two-level jump overcall of a major opening, the economical opponent-suit
  cuebid shows game-going support: 3+ trumps and 13+ shortage-adjusted points.
  Minor-opening cuebids and higher cuebids remain undefined; they may have a stopper-
  asking meaning in some partnerships.
- Natural, strictly balanced 2NT shows 11-12 HCP, and 3NT shows 13-15 HCP; both
  require the existing A/Kx/Qxx/Jxxx stopper approximation in the opponent's suit.
  2NT cannot be bid above a three-level preempt. Constructive 4M needs 3+ support
  and 13+ shortage-adjusted points. The separately modeled weak 4M preemptive raise
  can still qualify with five trumps and very limited strength.

These are explicit deterministic thresholds, not universal agreements or playing-trick
calculations. The selected responder treatment excludes responses after a four-level jump
preempt, penalty doubles, and scoring.

## Opener rebids after interference

### Stage recognition and rule applicability in competitive contexts

Direct competitive opener rebids use two explicit gates. `getNextBiddingRuleStage` recognizes only physical direct competitive opener
turns whose responder/advancer pattern has a declared continuation treatment. Within those turns,
an opener rebid rule must explicitly allow interference with `openerRebidAfterInterference: true`
or declare the applicable `interference` condition.  Rules declaring `openerRebidAfterInterference`
must also specify the applicable advancer call conditions when advancer makes a call other than Pass.
`AdvancerCallContext` classifies the fourth physical call by meaning (`raise`, `preemptiveRaise`,
`newSuit`, `responsiveDouble`, `cuebid`, and so on) so opener rules do not infer semantics from the
bid text alone.  For rules declaring `openerRebidAfterInterference`, candidate bids in relevant
natural opposing suits are excluded, and a natural notrump candidate requires a basic stopper in
each such suit before rule-specific refinement. Artificial cuebids and responsive Doubles do
not create a natural opponent suit merely because they name or affect a strain.

### Forcing responses and support continuations

After a natural forcing two-level new-suit response to a suit overcall, a medium opener
with 17-18 shortage-adjusted points and three-card responder-suit support may raise
to four of the minor as a constructive, below-game invitation, or to four of the
major as a game bid. These are separate rule meanings, not one generic
"invitational" classification. Maximum supported game raises require 19-21
shortage-adjusted points.

A natural forcing responder suit can retain selected descriptive opener rebids after a suit
overcall or takeout Double even when advancer competes naturally. The reviewed advancer actions are
a raise or weak preemptive raise of a suit overcall, or a natural unbid suit; advancer bidding a suit
responder has already shown naturally is classified with the artificial/cuebid side instead. An
ordinary simple raise has its own selected continuations after advancer raises, makes a weak
preemptive raise, bids a natural new suit, or makes a responsive Double. Minimum hands may Pass and
clear maximum hands can still bid game.

For a natural forcing responder suit, competition does not mechanically promote an unavailable
uncontested rebid one level higher. Opener can support responder below game, repeat a six-card
opening suit below game, retain an economical second suit or reverse only when that original call
remains available, and use the ordinary balanced notrump range only when that NT level remains
available.  The shared competitive filter requires a basic stopper in every relevant natural
opposing suit. The one-level forcing families use their normal four-card support threshold. A natural
two-level new-suit response after a suit overcall is a distinct forcing-one-round family,
independent of the uncontested `twoLevelNewSuitResponse` agreement; it promises five or more cards,
so three-card opener support is sufficient.

When a minimum opener has none of those selected descriptive continuations after advancer acts, a
real Pass is available because responder still has another turn. For extra-value hands with no
concrete modeled call, `scopeBoundary` guidance states what responder actually promised before
explaining the remaining judgment. The one-level overcall family promises at least 6 HCP and
normally five cards, subject to the existing four-card-major exception after a minor opening and
1D overcall; the two-level overcall family promises 5+ cards and 10+ HCP; the one-level response to
a takeout Double promises 4+ cards and 6+ HCP. Those responses would force opener for one round
without advancer intervention. The boundary then explains that Pass versus bidding
on can depend on playing strength, fit, honor location, vulnerability, and the level reached rather
than pretending the point model determines one call.

Ordinary medium game tries after a simple raise apply only when advancer Passes or makes a
supported simple raise; after the other advancer actions, 17-18-point hands use a
`scopeBoundary` because Pass versus continuing depends on competitive judgment not represented by
the point model alone.

A support cuebid and Jordan 2NT are artificial limit-or-better raises rather than natural new-suit
or notrump responses. With a clear minimum, opener rebids the agreed suit at the three level so
responder can continue; with a major-suit fit and enough combined values, opener bids game. With
minor support and extra opener values, both treatments use an explicit stopper/playing-strength
scope boundary rather than assuming 3NT or five of the minor from support points alone. The two
treatments use their own responder point floors and must not leak into natural-response or Jacoby
families.

Natural 1NT, weak two-/three-level new suits, and a weak jump raise after a takeout Double are
nonforcing responder actions. A minimum opener may Pass them rather than manufacture a rebid.
The selected 12–14-HCP minimum Pass treatment also accepts a legitimate opener with fewer
than 12 HCP when length points bring the opening to 12 or more; after natural 1NT the opener
must additionally be balanced or semi-balanced. A distributional hand after natural 1NT, or
a 15+-HCP opener after any of these weak responses, receives judgment guidance rather than
an automatic contract recommendation. This does not reclassify a weak response as forcing.
The explanations distinguish responder's specific weak suit or support requirements,
length-point opening valuations, and shortage-adjusted support valuations.

### Negative Double, Redouble, and physical Pass

After a negative Double of a natural suit overcall, opener first looks for four-card support in
one of the suits the Double implied. With advancer Pass, a minimum opener bids that fit economically,
a medium opener jumps one level, and maximum values place an implied major in game. When both
majors have already been named, the same fit logic can apply to the implied minors; maximum minor
values use a strong descriptive jump rather than assuming five of a minor is automatic.

If opener lacks an implied-suit fit, the selected fallback descriptions are a six-card opening-suit
repeat through the three level or the ordinary 12-14 1NT / 18-19 2NT rebid when that exact NT level
is still available and every naturally bid opponent suit is stopped. Once advancer acts, a still-
economical implied-suit fit remains descriptive, but competition must not promote a consumed
three-level call into an automatic game. A minimum opener with no selected descriptive route may
Pass and leave responder another turn. If extra values remain but no deterministic action survives,
a scope boundary explains the competing Pass/bid-on judgment rather than inventing a call.

With both opponents passing after an ordinary negative Double, selected first responder
rebids now include natural 3NT after opener's minimum 1NT or cheapest implied-minor
rebid (both majors already bid). After 1NT use the public 12–14 HCP range and the
33-HCP potential-slam threshold; opener promises an opposing stopper. After an implied
minor use balanced 13–16 HCP and basic stoppers in outside suits. Avoid a known major
fit. Other decisions in these reviewed auctions receive judgment guidance; further
opposing action or a stronger rebid remains outside this selected responder-rebid stage.

After responder's strength-showing Redouble of a takeout Double and advancer's Pass, opener may
also Pass; this waits for the doubler's next turn and does not create a general penalty-double
system. If advancer instead makes the selected weak suit escape, opener reaches an explicit
penalty/runout scope boundary rather than applying the rule for Pass. Responder Pass is also a physical call
that can matter to opener even though the compact partnership auction omits Passes: after a suit
overcall and Pass-Pass, opener reaches reopening/balancing guidance; after a takeout Double and
Pass-Pass, opener reaches doubled-contract runout/stand guidance. Semantic `responderCall` matching
therefore reads responder's physical first action rather than assuming the compact partnership
auction contains it.

### Natural notrump and game-going actions

After a natural nonjump suit overcall, ordinary direct NT responses remain 6–10,
11–12 and 13–15 HCP with balance and an opposing stopper. A separate exceptional
3NT treatment permits exactly 16 HCP, balance and an opposing stopper when there
is no known major fit or selected forcing natural suit, negative Double or support
cuebid. This practical accommodation is not a promise of the opponents' HCP or a
claim that slam is impossible. Natural new-suit lengths and negative-Double holdings
remain unchanged (both minors four or longer when both majors were named).
Strong responders without a suitable action after ordinary or jump suit overcalls
receive instructional judgment boundaries. Jordan, Redouble, and the opposing 1NT
boundary retain their existing meanings. See Larry Cohen's After the Opponents
Overcall (https://www.larryco.com/bridge-articles/after-the-opponents-overcall) for
the ordinary ranges and suit requirements; the exact 16-count exception is a selected
trainer policy rather than a universal teaching prescription.

The economical 2/1 diamond raise after 1D–2C–2D also applies following a reviewed
intervention if the same natural opener rebid and economical 3D remain available,
advancer passes, and the public game force remains active. No short-minor private
information or displaced action is used.

After a natural suit overcall, responder's natural 1NT/2NT/3NT bids keep their competitive natural
meanings on opener's next turn rather than inheriting forcing-1NT or artificial-major-opening
notrump meanings. Natural competitive 2NT is not Jordan (the artificial limit-or-better support
raise after a takeout Double). Selected continuations preserve ordinary balanced ranges, a six-card
opening-suit description, invitation acceptance/decline, and 3NT signoff. A Pass after responder's
1NT and advancer's Pass accepts partner's 1NT; after advancer raises the opposing suit, the same
minimum-hand Pass instead declines to compete further. The natural 1NT Pass requires balanced or
semi-balanced opener shape. A one-level suit opener with fewer than 12 HCP but 12+ points after
length additions may also make each selected minimum Pass after natural 1NT, 2NT, or 3NT; minimum
HCP decisions must not route these valid light openers to strong-hand slam guidance. Ordinary
13-HCP opener hands decline a natural 2NT invitation while 14–18 HCP accept with 3NT when
the natural NT invitation protection assessment qualifies.  Responder has promised the
overcall-suit stopper; opener need not duplicate it.  The HCP limits are unchanged.
Hands without a selected acceptance or minimum decline receive strain or slam judgment
guidance rather than a manufactured contract.
A natural three-level new-suit response after a suit overcall promises at least five cards and
13+ HCP, forcing to game. Opener can raise a responder major to game with three-card support,
or select 3NT with balanced/semi-balanced shape, a basic stopper in each naturally bid opposing
suit, and no known major fit. When advancer has raised, a six-card opening major plus 15 or more
length-adjusted points can qualify for game in that original major; this does not separately
assert that the major has a solid honor holding. Other shapes or missing stoppers reach a
game-placement boundary. Responder's game-going intention remains meaningful when advancer
competes, but the actual choice between bidding, defending, and doubling at higher levels
requires judgment; the app does not invent a compulsory bid or treat the boundary as confirming
Pass.

A competitive three-level jump raise after a suit overcall is weak and preemptive, not an
uncontested limit raise. A minimum opener may Pass; extra values use judgment guidance unless a
separate concrete call is modeled. The shared weak four-of-a-major preemptive raise remains a
signoff. With a minor-opening support cuebid, the minimum agreed-suit continuation remains concrete,
but extra values reach a stopper/playing-strength boundary rather than assuming minor game or 3NT.
After an opposing natural 1NT overcall, selected weak natural two-level suits and preemptive raises
are nonforcing and can be passed by a minimum opener; stronger continuations are deliberately
judgmental unless another concrete rule applies.

After natural two-level suit interference over a 1NT opening, the ordinary natural 2NT invitation
accept/decline and natural 3NT signoff continuations retain their meanings.
