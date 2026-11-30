# BiddyBop — Sandwich bidding implementation plan

This is the active specification for adding sandwich bidding and its continuations. GitHub master is authoritative. Read [spec.md](spec.md) and [code-style.md](code-style.md) with this plan. The bidding treatments, architecture and implementation sequence below are agreed. Make executable changes only in explicitly authorized small batches; read current master and synchronize the working ZIP sources before coding. Existing DONT and natural defense of opposing 1NT are independent of this work.

## Scope and conventions

Cover one-level suit opening – actual Pass – responder action, and selected physical +3 through +7 continuations by both partnerships. North opens, East initially Passes, South responds, West is sandwich overcaller; seats are illustrative, offsets relative to actual opening (including pre-opening Passes). Teach natural, commonly understood decisions and selected conventions already in the app. Favor a consistent treatment taught by multiple credible instructional authorities over personal conservatism. Numerical criteria below are BiddyBop teaching constraints where instruction relies on judgment; do not assert a universal bidding law. No vulnerability/scoring, speculative playing-trick engine, exhaustive defensive/penalty/sacrifice system or general +8 onward tree.

Use actual HCP unless explicitly stated as total points with length or shortage. Good suit = existing hasPreemptSuitQuality (two of AKQ or three of AKQJT); exceptional five = three of AKQJ including two of AKQ. Natural overcalls are cheapest legal nonjump bids in naturally unbid suits, relative to latest actual contract, nonforcing; no automatic elevation to higher levels, ordinary jump overcalls, unusual NT or cuebids. Do not apply a universal upper HCP cap to qualifying constructive overcalls/shape-promising Doubles. Retain independently qualifying natural and Double candidates, explaining actual hand-dependent preference without ranking machinery or rule/candidate order.

Ordinary optional competition uses explicit fallback Pass only when no constructive action qualifies; never infer Pass from zero matches. No independent conservative-Pass predicates in any family. Resolve underspecified ordinary/strong Pass predicates locally before implementing affected continuation rules: use concrete existing compatible hand predicates and identifiable unsupported treatments, not an invented universal Pass, arbitrary new HCP cap or subjective judgment engine. If no agreed reliable predicate exists, retain honest unjudged/boundary feedback. A broad qualifying Pass must not suppress a necessary scope boundary. Distinguish ordinary signoff, compulsory takeout, free bid, established force and judgment boundary. Preserve intentionally valid alternatives (e.g. borderline NT invitation Pass/accept). In relevant rejected guidance acknowledge experienced players may Pass despite a qualifying competitive bid; no categorical judgment that such Pass is bad bridge.

## Entry classification and West +3 initial calls

| Family | Response |
| --- | --- |
| A | Natural nonjump one-level new suit |
| B | Natural nonjump two-level new suit |
| C | Natural 1NT |
| D | Natural simple raise to two |
| E | Limit raises, natural 2NT/3NT, weak/strong jump shifts, artificial Jacoby/splinter, preemptive game raises and other higher responses |

Determine actual public meaning and active agreement before applying natural-suit, fit, stopper or force predicates. A printed strain is not necessarily natural; never infer hidden responder support or intended game force from private rule eligibility. Family classifications apply across all openings, not specialized rules for example auctions.

### A — natural one-level new suit

Initial actions and public promises are specified in [spec.md](spec.md#initial-sandwich-competition-after-a-natural-one-level-new-suit-response).
Use those promises for the following continuation batches.

### B — natural nonjump two-level new suit

Initial actions and public promises are specified in [spec.md](spec.md#initial-sandwich-competition-after-a-natural-nonjump-two-level-new-suit-response). Use those promises for the continuation batches.

### C — natural 1NT response

Initial actions and public promises are specified in [spec.md](spec.md#initial-sandwich-competition-after-a-natural-1nt-response). Use those promises for the continuation batches.

### D — natural simple raise

Initial actions and public promises are specified in [spec.md](spec.md#initial-sandwich-competition-after-a-natural-simple-raise). Use those promises for the continuation batches.

### E — higher, artificial and invitational responses

Initial actions and public promises are specified in [spec.md](spec.md#initial-sandwich-competition-after-higher-responses). Use those promises for the continuation batches.

## Continuations and rule inventory

Use explicit declarations only for the selected treatments below, in the existing topical rule arrays; put distinct sandwich treatments in appropriate //// sections, not separate rule arrays. Reuse existing declarations only when actual public meaning, hand requirements, forcing category and legal level agree; otherwise share calculations in distinct declarations. Do not add symmetrical higher-level branches merely because another family has them. Ordinary Pass or boundary for remaining judgment-heavy situations. No specialized opener support Double/Redouble, responsive Double, reopening/cooperative Double (+6/+8), penalty conversion, strong-doubler tree, strong-support cuebid, competitive NT convention or sacrifice system. Use existing kind: 'scopeBoundary' / scopeBoundaryWhen for meaningful unsupported treatment categories, not a separate rule kind or one boundary per legal call.

### North +4 — OpenerRebidRules

- A opener continuations and public promises are specified in [spec.md](spec.md#opener-rebids-after-sandwich-interference-following-a-natural-one-level-new-suit-response). Use them for subsequent stages.
- B/C/D/E opener continuations and public promises are specified in [spec.md](spec.md#remaining-opener-rebids-after-sandwich-interference). Use these for subsequent stages.

### East +5 — AdvanceRules and shared NaturalOneNtPartnerCallRules

Natural suit overcall: implemented advances and public promises are specified in
[spec.md](spec.md#sandwich-advancer-after-a-natural-suit-overcall). Use these for subsequent stages.

Takeout Double: implemented advances and public promises are specified in
[spec.md](spec.md#sandwich-advancer-after-a-takeout-double). Use those promises for subsequent stages.

- Natural sandwich 1NT: see shared NT section.

### South +6 — ResponderRebidRules

Implemented responder continuations and public promises are specified in
[spec.md](spec.md#responder-rebids-after-sandwich-interference). Use those promises in
Batch 10, distinguishing voluntary invitations from competitive raises and actual
natural calls from unsupported/artificial actions.

### West +7 — OvercallRules

- Ordinary nonforcing Pass after natural support/new suit, compulsory minimum takeout, free advance or invitational jump where appropriate. No automatic Pass for unmodeled strong or forcing hand. A/C/D strong-doubler/game acceptance after takeout is scope, no special threshold. B/E narrow Pass or scope.
- A after East natural support and South competition: cheapest 3M, West 6+ major, East promises 3+, guaranteed 9+ fit, 12+ shortage points; natural competitive nonforcing, no added HCP/honor test. Explain eight-card judgment caveat as for South. Four-level outbidding/sacrifice boundary.
- A after East natural raise and South Pass: existing independently compatible natural invitation/game criteria may be reused; no new strong-game ladder. After East independent new suit, Pass allowed because nonforcing; selected economical support with 3+ in normally 6+ suit and extras, or compelling own good 6+ repeat only if independently qualified existing treatment, otherwise boundary. No routine third suits, forcing cuebid or NT. Selected natural NT advance follow-up only where existing strength/stopper promises fit.
- Quiet sandwich NT continuations below; compulsory convention completion is not judgment-heavy optional competition.

### Fixed 16–18 natural sandwich 1NT

- Reuse NaturalOneNtPartnerCallRules and quiet Stayman/Jacoby/Texas machinery. Sandwich partner response strength always uses fixed 16–18 HCP, while existing opening and direct natural 1NT overcall response range behavior stays unchanged. Narrowly adapt oneNtResponseHcpShift and all dependent evaluations (evaluateHandConstraint, maybeSuppressOneFiveOrMoreMajorTransfer, oneNtTwoNtInvitationApplies, oneNtNaturalMinorInvitationApplies, oneNtGameGoingLongMinorBoundaryApplies, naturalOneNtOvercallerInvitationApplies). Consider naming clarity of hcpRelativeToOneNtOpening only during actual implementation; no unrelated cleanup. No parallel NT system or settings object.
- East +5 after North physical Pass: ordinary 16–18 response inventory: Pass 0–6 HCP absent preferable suit route (not necessarily balanced); Stayman 7+ with qualifying major; Jacoby transfers with 5+ target; natural weak 2M with Jacoby off; natural 2NT 7–8 balanced subject to existing disabled-convention exception; good 6+ minor invitation at 7–8; balanced 3NT 9–14; natural game-forcing 3M at 9+ with Jacoby off; Texas or natural 4M under corresponding agreement at 9–14 with 6+ target and no four-card other major. Preserve existing other applicable meanings, no expanded slam system. Both 5+ majors: weak both transfers, 7–8 heart transfer preference, 9+ spade transfer preference. Adapt suppressor to sandwich actual partner context; if direct behavior changes, identify and separately review before accepting change.
- Extend matchesPartnerNaturalOneNt and getNaturalOneNtOvercallAdvance with narrow physical +3/+5/+7 context and intervening Pass checks. Reuse refineNaturalOneNtOvercallStayman/Jacoby/Texas, existing fitting A/K/Q minor invitation acceptance, natural 3M game placement with Jacoby disabled (doubleton 3NT, 3+ 4M). Stayman replies retain hearts-first with both majors. No superaccepts. West's natural 2NT invitation response: 16 Pass, 17 both Pass and 3NT, 18 accept. Borderline invitation alternatives are established meaning, not subjective competitive Pass predicates.
- North/South substantive interference disables quiet convention paths; no automatic competitive NT convention tree. Distinguish artificial printed strain from natural suit. Preserve historical force semantics: Stayman/Jacoby one round, Texas game force and completion game placement, natural 2NT nonforcing. Audit isGamePlacement and getUnmodeledContinuationForce; no separate force ledger or general +8 tree. Stayman may require a further East turn beyond +7; explain an outstanding obligation or scope boundary rather than claim the reply places the contract.
- **Learner explanations:** State the actual promised 16–18 HCP range in ordinary bridge language; do NOT mention configured opening range, settings implementation or programmer terminology in learner guidance. Example: “Partner's sandwich 1NT overcall promises 16–18 HCP. Your eight HCP meet the 7–8-HCP range for a natural 2NT invitation.” Decline example: “Your sandwich 1NT overcall promises 16–18 HCP, and you have 16 HCP. Being at the bottom of the range, you can pass partner's invitational 2NT.” Reuse ntOvercallerRebid evidence and existing explanation dispatch; no duplicate explanations.
- Integration tests: sandwich 7-HCP invitation and 9-HCP game under either opening range; qualifying Stayman and transfer options/preferences; 16/17/18 invitation decisions; North/South interference guards; completed Texas satisfies force; DONT isolation; direct/uncontested unchanged unless separately approved. Validate real full deals, do not manufacture unreachable slam branches or demand every theoretical HCP edge have a practice deal.

## Source architecture and matcher invariants

- Implement against the physical stages, public interpretation, shared arrays, and interference/matcher semantics in [spec.md](spec.md). Review declaration-level reuse in the relevant continuation batch; explicit none isolates existing rules until then. Keep direct gates and the quiet three-call continuation invariant. Extend the shared natural 1NT matcher only with its fixed-range treatment in the NT advance batch; preserve the other two special NT paths. Use actual physical +4/+5/+6 for obligation/displacement, not the compact auction. Reuse selective fallback suppression, not global suppression.
- Code style: callers before callees, types before dependents, retain meaningful comments and //// sections, explicit conditions. No broad renames or duplicate large functions. At each batch reaffirm bidding meaning and choose unchanged reuse for identical responsibilities, modest parameterized reuse for shared calculations with differing inputs, or separate concise functions sharing lower-level helpers when policy/control flow diverges; avoid flag-heavy generalization and duplication of substantial logic. Comment physical Pass, stage offsets, interference defaults, helper parameters and shared-purpose invariants locally. Keep explanations.ts organized as one file; no size-only splitting.

## Shared evaluations and evidence

- Preserve existing auction matching, callRefinement, appliesWhen, callEvidenceBuilder, CallEvidence and explicit candidate-selection pipeline. Builders observe facts, not eligibility; applicability owns evaluated requirements. Avoid overwriting requirements through shallow evidence merge; preserve evidence for candidates rejected in refinement as well as applicability. No new evaluation framework, public-promise database or force ledger.
- Reuse `guaranteedFitRequirement` in common-rule-helpers.ts for competitive raises and minor-repeat fit. Supply the context-specific publicly promised minimum, never the hidden partner hand. Its requirements evidence records own length, partner minimum, guaranteed combined length, required length and outcome. Reuse `getSandwichOpenerRebidKind` / `sandwichOpenerRebidKind` and `getSandwichAdvancerCallKind` / `sandwichAdvancerCallKind` where the distinction between physical Pass and a reviewed natural opener action is appropriate; unsupported/ambiguous actions remain distinct.
- opener-rebidding-functions.ts: reuse natural repeat/raise/NT/new-suit refiners and hand constraints at correct legal levels. Adapt refineOpenerReverseRebid/openerSecondSuitApplies for genuine normal-level reverse and first suit longer than second, preserving direct/uncontested diagnostics. Do not indiscriminately generalize getOpenerForcingResponseCompetitionInfo beyond its direct assumptions.
- West +7: share context/support calculations from naturalSuitOvercallerRebidApplies, contestedSuitOvercallerRebidApplies, getSuitOvercallerAdvance/getContestedSuitAdvance only where meanings agree; do not expand wholesale direct strong-doubler or artificial continuation systems. Selected Pass, A competitive 3M, independently applicable natural actions, quiet fixed-range NT, otherwise scope.
- CallEvidence: reuse requirements, naturalOvercallSuit, naturalOvercallStrength where semantically valid, unbidSuitSupport, openerSuitLength, takeoutSuitSelection, ntOvercallerRebid, suppressedBy. Extend narrowly for exceptional suit quality, actual contract, guaranteed fit. Do not invent direct-only evidence for sandwich. explanations.ts stays one organized file; adapt existing natural overcall/Double/takeout advance/contested rebid/NT/responder positive and failure sections using evidence, no duplicated evaluations. Honor all approved learner judgment caveats; ordinary bridge language, not settings/programming language.
- Source integration: auction.ts, bidding-types.ts, common-rule-helpers.ts, biddingEvaluation.ts, existing four topical function/rule families, natural-1nt-partner-calls.ts, explanations.ts, BidPanel.tsx. Follow docs/code-style.md (callers before callees, types before dependents, //// sections, explicit conditions and meaningful comments, no speculative wrappers). Verify actual executable sources against master and fresh ZIP before implementation; preserve before/after direct and uncontested diagnostics/explanations, focused permanent tests only.

## Practice and verification

Use existing topical practice buckets and modules (natural suit/NT/Double overcalling, opener/responder rebids, advances and overcaller rebids); no separate sandwich or DONT menu groups or family taxonomy. Prefer extending existing validated sandwich practice auctions through the next interesting supported decision, retaining their topical buckets and all preceding calls. Add a new complete deal only when the existing hands cannot teach an important treatment; use focused tests for numerical edge cases rather than creating another deal solely for coverage. End each practice auction at last interesting call, not at a prescribed stage or after uninteresting filler. All four explicit 13-card hands, North dealer, 52 unique cards, 40 HCP, legal auction and suitable preceding calls under actual required agreements. Validate authored deals with existing validator and evaluator; no unvalidated illustrative deals, impossible point allocations or artificial coverage quotas. Use npm run project:stats -- --unreached for stage-specific coverage and IDs. Review gaps for educational value before adding practice deals, especially overcaller rebids, competitive opener rebids and new sandwich treatments; ordinary force completions, rare slam/defensive situations and scope boundaries may warrant temporary cases rather than practice additions. Do not add deals solely for a percentage target. Reuse RuleTestDeal role-based expectedOvercallCalls/expectedAdvanceCalls/expectedOvercallerRebidCalls where unambiguous; use the shared expectation offsets in tests/stats.ts, independently checked by tests/rule-tests.ts. Resolve any real ambiguity in test expectation roles with smallest explicit adaptation; do not build parallel corpus.

Focused regression coverage:
- All six B entries and E natural/artificial classification, agreement switches, legal cheapest vs jump, exact threshold/one below and five/six-card distinctions. Re-run existing A/C/D tests for overlap, public promises, shape, shortness, and fallback isolation.
- Actual stages: direct 1C–1H–1S; balancing 1C–P–P; sandwich 1C–P–1H; West Pass quiet rebid; West suit/Double/NT interference; North Pass vs bid; East advance; South Pass/bid; pre-opening Pass; no new stage after 1NT/2C; completed null. Omitted/none/present/ignored/concrete interference constraints and existing direct guards.
- Natural raise ordinary vs competitive, guaranteed nine vs eight for South/West; quiet invite vs displaced competitive. Minor repeat 5 vs 6 and 2 vs 3 support; real reverse vs displaced and new force. C delayed major support. B Standard vs established 2/1 GF, E natural 2NT vs Jacoby, weak vs strong shift, splinter shortness, preemptive game placement, private support route vs public promise.
- NT fixed 16–18 under both opening ranges; 7 invitation, 9 game, weak transfer/signoff, Stayman, two-long-major preference, 16/17/18 acceptance, interrupted convention, Texas completion, DONT on/off isolation. Verify real feasible deals; not every theoretical strength edge requires full practice deal.
- Frozen temporary baseline: biddy-sandwich-frozen-baseline.tar.gz (external archive, reattach to new chat; never add to repository). README.txt describes replay.cjs, six frozen input JSON files and corresponding original NDJSON outputs, summaries, and force-probe.cjs / force-probe-results.json. The original snapshots predate the public-call-meaning corrections described in spec.md. Use a replay against current master as the incremental reference, preserving the original snapshots. 7,703 contexts / 108,642 call evaluations, 630/632 distinct positive executable IDs, openerRebid 203/205, overcallerRebid 91/91, boundaries 64/93. Two structurally unreachable opener rules under existing direct nonjump overcall contexts: opener-rebid-game-implied-major-after-negative-double-medium and opener-rebid-game-major-after-overcall-three-level-forcing-response; do not broaden for coverage. Coverage is representative, not exhaustive paths or complete browser UI transcript. Do not regenerate inputs from changed rules. Replay identical inputs against the preceding verified batch reference, capture incremental reference and preserve original snapshots; compare stable call/rule identities, ordering, matched/rejected diagnostics, evidence, telemetry, explanations, stage/status, scope/force/end-force/next-turn where captured. Review every changed outcome; preserve the public-meaning and historical-force corrections in spec.md. The corrected external replay harness passes board.dealer to historical-force functions. For a new chat, reattach three files: fresh source ZIP matching master, original immutable frozen baseline archive, and latest verified incremental reference archive. Keep the original outputs and starting-master reference locally for historical diagnostics; the latter is not needed for routine incremental replays. Keep all temporary inputs, scripts and outputs outside project for this mission. Synthetic failed-setup cases are not validated practice deals. No permanent wording snapshots. Preserve direct/balancing/uncontested/DONT, convention and force behavior except approved corrections.
- Permanent public-information isolation tests: hold acting hand, dealer, public auction and agreements constant while redistributing other seats' cards (valid complete deals where feasible); require identical current eligibility, public promises/force, guaranteed fit, scope and acting-seat guidance. Compare ordinary natural response with privately game-going support route; a genuine public 2/1 force must not depend on whether earlier bidder met hand criteria. Distinguish prior-bid retrospective feedback from public inference. Audit helper reuse and full-board callers for other leakage paths. Test explicit none versus omission/ignored/present/other and special matcher paths. Assert both intended and forbidden rule matches, independent qualifying alternatives and narrowly targeted suppressors.
- Run build and test:rules (zero failures); verify CI and squash merge approved small feature branches, concise past-tense commit subject. Verify each merge on master. Update spec.md, relevant rule-tests.md and by-the-numbers.md as implemented, not historical design logs. Reaffirm bidding treatment and reuse decisions with each batch.

## Remaining implementation sequence

Each sandwich batch is independently buildable/testable, with its own evidence, positive/rejected explanations, focused tests, and validated practice deals in existing topical buckets. Spot-check reputable bidding authorities when proposing or materially refining bidding treatments, especially exact strength/shape/suit-quality constraints or decisions elevated to the user. Prefer two independent sources where practical; distinguish widely taught guidance from BiddyBop-specific teaching constraints, and flag meaningful disagreement rather than silently changing agreed treatments. Follow the instructional explanation policy in spec.md for positive and rejected bids. Reaffirm actual hand requirements, public promises, legal levels and reuse versus separation before code generation. Resolve only concrete gaps rather than reopen settled bidding decisions. Add practice auctions only through the last interesting supported call; extend existing new deals in later batches when useful. Maintain exact regression comparisons and seek approval for demonstrated changes to existing behavior.

10. **Natural/takeout overcaller +7:** overcalling-rules/functions, shared evidence and explanations. Share getSuitOvercallerAdvance/getContestedSuitAdvance and natural/contested calculations only where promises align. Nonforcing Pass, selected natural actions, A competitive 3M guaranteed nine, compulsory vs invitational takeout response; no direct strong-doubler machinery. Existing topical overcaller-rebid practice/test cases.
11. **Fixed 16–18 NT advances +5:** natural-1nt-partner-calls, types/evaluator/explanations, relevant advancing deals. Extend matchesPartnerNaturalOneNt and actual partner-NT context; audit all oneNtResponseHcpShift callers and maybeSuppressOneFiveOrMoreMajorTransfer (getPartnerOpeningCall currently recognizes actual opening, not overcall). Preserve direct and opening behavior. Responses/conventions under both opening ranges; realistic complete practice deals and focused theoretical threshold tests where full deals impractical.
After Batch 11, rename the two `CallEvidence` discriminators `naturalResponderRebid.family` and `conventionalResponderRebid.family` to `kind`, with their consumers and tests. These identify evidence kinds rather than rule families; no eligibility or explanation changes.

12. **Fixed 16–18 NT rebids +7:** overcalling-rules/functions, evaluator and explanations. Adapt getNaturalOneNtOvercallAdvance, Stayman/Jacoby/Texas refiners and invitation acceptance; 16/17/18, both majors, convention interruption, fitting-honor minor invitation and natural game placement. Reuse the gamePlacement category for Texas completions; requests are game forcing. Verify game force and later Stayman guidance, no general +8 tree.
13. **Final integration:** family-by-family A–E vertical review from +3 through +7, including intentionally unsupported cells, and horizontal cross-stage/family collision review: public promises vs subsequent requirements, force, natural/artificial, levels, matcher/refiner/applicability isolation, suppressor targets and independent alternatives, agreement switches and evidence/explanations. Include public-information invariance and direct/balancing/uncontested/DONT isolation. Compare original baseline to final behavior, resolve demonstrated regressions, validate full new practice auctions and all preceding calls, run build/test:rules/project:stats, update spec.md/rule-tests.md/by-the-numbers.md from actual implemented state.

Remove completed steps and obsolete implementation details from this plan as work proceeds; move durable implemented agreements and scope into spec.md with concise references for dependencies still needed. Do not retain completed checkpoints or rejected alternatives. Remove the plan when the mission is complete. Obtain explicit authorization for each executable batch.


## Follow-up instructional consistency review

After sandwich integration, perform a targeted review of existing explanations for the
instructional distinction in spec.md, not a second comprehensive rule-by-rule wording
cleanup. Prioritize conservative and deterministic competitive strength, suit-quality and
shape cutoffs; rejected near-threshold calls and cautious Passes; advancing and subsequent
competitive rebids. Review representative generated positive and negative explanations
and shared guidance on both sides of thresholds, spot-check instruction where useful,
and make localized wording improvements without changing bidding behavior unless a
concrete substantive issue is separately approved. Use regression comparison to verify
behavioral isolation; avoid repetitive disclaimers and preserve established partnership
agreements. Remove this review item when resolved.
