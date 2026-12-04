# BiddyBop by the Numbers

Regenerate this statistical snapshot with `npm run project:stats`. The command
reads the current source declarations and practice corpus, writes this document,
and prints a short summary. It is not part of the normal build or test commands.

## Counting definitions

- **Rule declaration**: one entry in a rule collection. A distinct ID may appear in more than one collection.
- **Executable rule**: a rule that can qualify a call, excluding `scopeBoundary` declarations.
- **Practice selection**: one bucket entry; the same deal may appear in two buckets.
- **Matched recorded call**: rule that qualified the authored call at its exact auction position.
- **Qualifying alternative**: a different call that qualified at that recorded position.
- **Considered in diagnostics**: the evaluator assessed the rule as a candidate at a recorded position. The rule may have failed; being considered is **not** evidence that its bid qualified or that an explanation was displayed.
- **Cited in core feedback**: a bracketed rule ID emitted by the shared explanation assembler during replay. It does not include practice-specific interface notes and does not by itself prove the explanation was useful.

## Rule inventory

| Measurement | Count |
|---|---:|
| Executable rule declarations | **741** |
| Distinct executable rule IDs | **717** |
| Extra executable declarations from reused IDs | **24** |
| Scope-boundary declarations | **126** |
| Distinct scope-boundary IDs | **125** |
| Combined executable plus scope declarations | **867** |
| Distinct IDs including scope boundaries | **842** |
| Distinct IDs with a nonempty title | **842** |
| Distinct IDs with a nonempty meaning | **835** |
| Distinct IDs with nonempty guidance | **522** |
| Distinct IDs with both meaning and guidance | **515** |
| Distinct IDs with meaning only | **320** |
| Distinct IDs with guidance only | **7** |
| Distinct IDs with neither meaning nor guidance | **0** |

A rule ID can occur in more than one collection, principally responding and
advancing. The difference between declarations and distinct IDs applies to
both executable rules and scope boundaries; reused IDs do not necessarily
represent independent bidding treatments.

## Practice corpus and primary test assertions

| Measurement | Count |
|---|---:|
| Practice buckets | **70** |
| Distinct practice-deal definitions | **727** |
| Practice selections | **727** |
| Recorded auction calls across practice selections | **3,512** |
| Calls at supported evaluator stages | **3,186** |
| Calls without a supported-stage classification | **326** |
| Practice-guidance notes across selections | **32** |
| Primary positive call/rule assertions | **1,897** |
| Primary elimination assertions | **870** |
| Primary call-order assertions | **30** |
| Primary recorded-call checks | **1,792** |

Primary assertion counts use the declared expected calls and rule IDs,
rejected calls, ordering pairs, and tested auction positions from the practice
corpus. These are not the same as replaying every auction call, which includes
opponent actions and deliberately unjudged turns. The full rule-test suite
also runs separate regression and agreement-compatibility checks.

## Rule reach during recorded-auction replay

| Distinct executable rule IDs | Count |
|---|---:|
| Qualified a recorded call | **581** |
| Qualified recorded call or a different alternative | **596** |
| Considered in evaluator diagnostics | **690** |
| Cited in generated core feedback | **596** |
| Cited when not qualifying the entered call | **124** |
| Not represented by a qualifying call or alternative | **121** |

**Executable rule coverage:** 83.1%.
**Applicable scope-boundary IDs:** 5 of 125
(4.0%). Scope boundaries are not qualifying calls.

Unrepresented executable IDs are distinct from the separate scope boundaries.
A rule considered in diagnostics may have failed an eligibility requirement;
a rule cited in feedback may only appear in an automatically generated list.
Neither statistic alone establishes the instructional quality of a rule.

### By rule collection

| Collection | Executable declarations | Scope boundaries | Matched recorded call | Matched recorded or alternative | Unreached | Considered in diagnostics |
|---|---:|---:|---:|---:|---:|---:|
| Opening | 13 | 0 | 12 | 12 | 1 | 13 |
| Responding | 117 | 4 | 106 | 107 | 10 | 117 |
| Overcalling / overcaller rebids | 147 | 34 | 111 | 111 | 36 | 145 |
| Advancing | 121 | 11 | 113 | 114 | 7 | 121 |
| Opener rebids | 235 | 46 | 176 | 188 | 47 | 217 |
| Responder rebids | 108 | 31 | 82 | 83 | 25 | 101 |

**Considered in diagnostics** means that during replay of a recorded decision,
the evaluator included the rule among those it examined. The rule could have
failed its strength, suit, shape, auction, or other requirements. The number
is **not** a count of qualified bids or explanations actually displayed.
**Column caution:** An ID may be declared in multiple collections (especially
responding and advancing). The reach columns therefore overlap; their totals
cannot be added to obtain the distinct-ID counts above.

### By actual bidding stage

| Stage | Executable IDs | Qualified | Coverage | Unreached | Applicable scope boundaries / total |
|---|---:|---:|---:|---:|---:|
| opening | 13 | 12 | 92.3% | 1 | 0 / 0 |
| responding | 117 | 107 | 91.5% | 10 | 1 / 4 |
| openerRebid | 235 | 188 | 80.0% | 47 | 0 / 46 |
| responderRebid | 108 | 83 | 76.9% | 25 | 0 / 31 |
| overcalling | 21 | 21 | 100.0% | 0 | 4 / 6 |
| balancing | 6 | 6 | 100.0% | 0 | 0 / 1 |
| advancing | 108 | 94 | 87.0% | 14 | 0 / 6 |
| overcallerRebid | 91 | 56 | 61.5% | 35 | 0 / 19 |
| sandwichOvercalling | 18 | 18 | 100.0% | 0 | 0 / 6 |
| sandwichAdvancing | 31 | 20 | 64.5% | 11 | 0 / 6 |
| sandwichOvercallerRebid | 16 | 11 | 68.8% | 5 | 0 / 2 |

Shared rule IDs count separately in each stage; a response does not establish
reach as an advance. A scope boundary counts when it remains applicable after
candidate suppression, not necessarily when selected for display.
To list the exact unreached executable IDs by stage, run
`npm run project:stats -- --unreached`.

### Interpretation of unreached executable IDs

The 121 distinct executable IDs not reached by a qualifying
call are **not** scope-boundary declarations. They include specialized slam
choices outside the practice priorities, unexercised alternatives in bidding
families that have qualifying sibling treatments, and other uncovered
continuations. These are qualitative review categories, not an automatically
verified partition; no separate numerical category breakdown is maintained.

A qualifying sibling does not test an unreached rule's own eligibility or
explanation. The count is useful context, not a coverage target, and does not
justify adding practice deals solely to increase the percentage.

