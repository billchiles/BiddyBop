# Rule Tests

The prepared practice deals in the stage/family `src/models/*-test-deals.ts` files teach
selected bidding situations to students. The rule-test runner also reuses these deals to
check the bidding evaluator. `src/models/test-deals-registry.ts` defines the
shared deal types and assembles those files into practice buckets. Run `npm run test:rules` to
evaluate every bucket, including deals
requiring non-default partnership agreements. No application build or browser is needed. To
capture failures and the summary, use `npm run test:rules > rule-test-results.txt 2>&1`.
The runner continues through all independent test groups, even if one throws an unexpected
exception. The final line says `ZERO errors in all tests.` or reports the total error count;
a nonzero total still makes the command fail.

Every practice deal starts with North as dealer and specifies all four hands. The runner
checks that orientation and each guidance note's recorded turn; board construction validates
hand sizes and rejects duplicate cards. These checks apply to the practice deals, while
separately constructed tests still exercise other dealers and openings after initial Passes.

The runner verifies recorded call/rule pairs, selected eliminated calls, selected relative call
orders, and the actual call recorded for each tested stage. It does not choose a bid for the
player, validate the bidding treatment against outside sources, or measure exhaustive code-branch
coverage. Stages not declared on a deal are skipped; explicitly empty expectation arrays and
expected calls with no rule IDs are malformed test data.

The shared `getTestedStages` helper in `tests/stats.ts` derives expectation positions
from the authored physical auction independently of evaluator routing. Direct overcall,
advance and overcaller-rebid expectations use opening-relative offsets +1/+3/+5;
sandwich expectations use +3/+5/+7. The primary runner separately asserts the actual
stage. `stats.ts` can run without the test runner, and importing its helper does not
write the report. Stage inventories respect special shared NT matcher restrictions.

The runner also performs a separate **agreement-compatibility meta-check**. It tests the recorded
practice call at each declared stage under four representative settings: Stayman/Jacoby/Texas all
on; Stayman/Jacoby on with Texas off; Stayman only; and all three off. A deal is checked under
one of these settings only if its `requiredSystem` allows it. Other agreement settings come from
the deal's requirements or the defaults. This catches omitted convention requirements that could
otherwise put an unsupported auction into the practice-deal dropdown. It does not rerun the positive,
elimination, or ordering assertions under every setting: those can legitimately vary by agreement,
and four representative settings do not cover all eight possible combinations. The report keeps
compatibility counts separate from primary assertion counts.

This document records **variations that have executable tests**, not unimplemented work or a
second copy of the deal definitions. Add an entry when a new test establishes a meaningful
bidding distinction, especially a point-range boundary, a refiner outcome, or an agreement
contrast. Keep each deal's `description` useful to the person practicing it.

## Recorded coverage

For current practice-deal counts, primary test assertion totals, and rule-reach
statistics, see [`by-the-numbers.md`](by-the-numbers.md). It is regenerated
from the rule and practice sources with `npm run project:stats`; the normal
`test:rules` command separately reports assertion results and failures.


Public call-meaning checks use auction prefixes and agreements without a board. They distinguish
Standard and 2/1 responses, forcing and previously passed-hand 1NT, weak and strong jump shifts,
reverses, artificial Jacoby descriptions, natural game placements, all three Texas completion
contexts, and unknown or conflicting meanings. Two ordinary eligibility checks protect the
previously passed responder’s nonforcing 1NT support route and the unpassed 2/1 opener continuation.

Historical public-force isolation checks use three pairs of fully specified boards with the
same acting hand, auction and agreements: the private game-going versus limit-support new-suit
route, a qualifying versus understrength 2/1 response, and a qualifying versus understrength
reverse. They require identical current evaluation, outstanding obligation, guidance and
auction-end feedback while allowing retrospective qualification to differ. The reverse pair also
checks responder-Pass feedback; all pairs check recorded-call substitution. Additional public
auction checks protect passed-hand and jump-shift agreement distinctions, the ambiguous implied-minor
rebid after a negative Double, weak-two 2NT Texas request/completion and disabled Texas, and the
penalty-conversion exception to auction-end guidance.

Sandwich infrastructure checks cover the physical +3 through +7 stages, auction completion,
pre-opening Passes and rotated dealers; natural versus artificial/unsupported interference;
Standard versus 2/1, weak versus strong jump shifts, and forcing 1NT. They also check DONT
independence, explicit `none`/`present`/`ignored`/concrete constraints and omission, and that
special NT matching cannot bypass declared constraints. Explicit interference arrays protect
reviewed reuse without admitting other interventions. Existing direct and quiet rules do not
leak into unreviewed sandwich turns; unimplemented continuation stages and unknown response
meanings remain unjudged.

Initial sandwich one-level new-suit competition tests cover all six entry auctions, the
public economical suit inventory (including rejection of cuebids/jumps), natural 1NT and
forcing takeout Double, and DONT independence. Fixed complete synthetic deals check
actual HCP and shape thresholds, exceptional five versus good six, both unbid-suit lengths,
both stoppers, both opening NT ranges, uncapped constructive strength, Pass suppression,
and the strong boundary. Redistributing the earlier bidders' cards leaves the current
hand's evaluation unchanged. Both overlapping natural/Double alternatives are protected
by practice expectations, and each of the eight new practice auctions is replayed through
all preceding calls. The outstanding sandwich Double force is independent of the hand,
is displaced by substantive opener competition, and does not warn of a broken force
when the doubled contract is left in for penalties. The new practice selections use the
existing simple-suit, takeout-Double and natural-1NT buckets.

Initial sandwich natural-1NT and simple-raise competition tests exercise all eight entries,
public economical suit inventories and takeout promises under forcing/nonforcing 1NT and both
DONT settings. Fixed complete synthetic boards cover HCP and suit-length thresholds, honor
quality, opener shortness, all three unbid suits, the required four-card unbid major,
singleton/doubleton thresholds after raises, independent natural and Double alternatives,
ordinary fallback and exceptional-hand boundary precedence. The current evaluation must be
invariant to redistribution of earlier bidders' cards. Complete authored practice deals verify
every preceding call in the existing overcall buckets. The convenient-minor explanation changes
preserve the original hand-qualification predicates and public categories.


Initial sandwich two-level new-suit and higher-response tests cover all six Standard/2/1
entry permutations, natural invitations, true weak/strong jump distances, natural game
placement, Jacoby/splinters, direct Blackwood and unknown meanings. They check the public
economical suit inventory and interference classification, no positive Double/NT/higher-level
leakage, exact HCP/length and exceptional-honor cutoffs, defensive and displaced competitive
boundaries, no universal fallback-Pass HCP cap, public historical forces after interference,
and invariance to redistribution of the earlier bidders' cards. All nine new complete
practice auctions replay every preceding call. Initial sandwich fallback suppression uses
qualifying calls and boundaries, not rule IDs; the earlier treatments must remain unchanged.

Sandwich opener rebids after natural one-level new-suit responses exercise all 24 modeled
intervention auctions (both DONT settings), public natural/forcing/invitational distinctions,
and exclusion of unsupported bids. Thirty fixed complete threshold hands cover support and
repeat ranges, ordinary six-card repeats without an extra honor test, displaced versus voluntary
three-level repeats, longer first suit on a genuine reverse, actual and implied stoppers, and
Pass/boundary precedence. Redistributing other seats' cards leaves current evaluation unchanged.
A genuine reverse establishes a new force, preserved after opposing Pass and interrupted by
substantive competition. Thirteen complete practice auctions in the existing opener-after-
interference bucket validate all preceding calls, including the original 1C–P–1H–1S–2H deal
and the independent repeat/second-suit alternatives.

Remaining sandwich opener rebids have 35 independent public-call inventories under both
DONT settings and 16 focused threshold hands. Check real versus implied stoppers, voluntary
versus displaced repeats, guaranteed nine-card minor fits, Standard reverse versus 2/1
shape-first second suits, game-force preservation, and fallback/boundary suppression. Twenty-six
complete practice auctions in the existing opener-after-interference bucket validate every
preceding call. Unsupported initial interference against an established game force is tested
with focused legal contexts, not by inventing a supported West overcall practice expectation.

Natural sandwich suit advances have 27 independent public-call inventories under both
DONT settings and 39 focused threshold hands. Verify actual opener-rebid classification,
ordinary versus displaced economical raises, different A/C/B/D/E support requirements,
public five- versus six-card promises and guaranteed fit, nonforcing independent new suits,
all actual opposing stoppers, competing fit/NT alternatives, fallback Pass without a fixed
HCP ceiling, and judgment boundaries rather than unmodeled level promotions. Verify both
positive and forbidden calls, private-hand redistribution invariance and historical-force
isolation. Fourteen complete practice auctions (six extended existing deals and eight new
ones in existing topical buckets) validate every preceding call. The frozen replay retains
its original inputs; no permanent wording snapshots or synthetic failed-setup practice deals.

Sandwich takeout advances have 15 independent public-call inventories under both DONT
settings and both major-1NT response treatments, and 24 focused threshold hands. Check
compulsory zero-HCP and three-card fallback, actual three-level economy after a simple
raise, 8-HCP invitation floor, 9–11 length points, guaranteed fit from two- or three-suit
public promises, suppression of minimum by a qualifying jump, and minimum retained when
no invitation qualifies. After a natural opener bid, verify 6–10 length points with a
known eight-card fit, fallback Pass, displaced-fit and stronger-hand boundaries, no free
jump, and no ordinary penalty Pass over an outstanding Double. Check public inventories,
private-hand redistribution invariance and historical force. Five complete practice
auctions (four extended existing deals, one new invitation deal) validate every preceding
call. The original frozen inputs remain unchanged; all 7,703 contexts and 108,642 call
evaluations replay identically to the preceding reference. The frozen corpus predates
these new practice advances; the focused tests provide the new-treatment coverage.

Sandwich responder rebid tests verify 16 selected public meanings (both DONT
settings) and 16 focused complete synthetic threshold hands. Cover ordinary invitations
versus displaced competitive raises, guaranteed eight versus nine trumps, the six-card
competitive minor promise, diamond fit and opposing stopper requirements, independent
good-six repetition after opener Passes, displaced action and penalty-conversion
boundaries, exact three-card delayed support, and minimum competitive major acceptance.
Check that a forcing-1NT agreement does not create a manufactured minor promise in the
reviewed competitive context. Redistribute the other hands without changing responder
or the auction; verify current evaluation invariance. Check the genuine reverse force
with/without subsequent intervention and the historical 2/1 force without below-game
signoff. Four extended existing practice deals replay all preceding calls. No new
practice bucket. The original frozen 7,703 contexts / 108,642 evaluations are compared
with the preceding reference; seven formerly unmodeled +6 sandwich contexts now have
positive calls or explicit boundary guidance. All other contexts are behaviorally
unchanged after normalizing only the explicit responder-rebid reuse declaration metadata.

Sandwich overcaller rebid tests verify 23 public meanings under both DONT settings
and with/without a pre-opening Pass, plus 24 focused complete synthetic threshold
hands. Distinguish voluntary major invitation/game from competitive 3M with six
trumps and a guaranteed nine-card fit, exact shortage/HCP thresholds, constructive
nonforcing side-suit support versus the good-six repeat, NT invitation and ordinary
Pass. Verify compulsory minimum including economical three-level response, genuine
single-jump invitation, free takeout advance, penalty-conversion and unsupported
boundaries, and the previously passed advancer's lack of a fit promise. Redistribute
all earlier bidders' cards while preserving the acting hand, public auction and
agreements. Eight complete practice setups (seven extended existing deals and one
new complete own-suit-repeat deal) validate every preceding call. No new practice
bucket. All six frozen output files (7,703 contexts / 108,642 call evaluations) are
byte-for-byte identical to the preceding reference; the original frozen corpus does
not exercise these new +7 paths.

Natural sandwich 1NT advance tests verify 14 public meanings, convention-off natural
meanings, and 26 focused hands under both opening ranges and both DONT settings.
Check quiet +5 context, pre-opening Pass, renewed opener competition, fixed 7–8 HCP
invitations and 9-HCP game, Stayman and weak Jacoby, two-major transfer preferences,
Texas and natural game routes, minor quality, long-minor boundary, and public forcing
obligations independent of other private hands. Six complete practice setups (one
extended existing deal and five new deals in the existing natural 1NT advancing
bucket) replay every preceding call. Shared public natural invitation derivations
and categories are explicitly corrected without changing existing hand requirements.


Natural sandwich 1NT rebid tests exercise 31 threshold and convention cases at
physical +7 under both opening ranges and DONT settings, including a pre-opening
Pass and redistribution of the other three hands. They verify exact qualifying calls,
16/17/18 invitation choices, all Stayman patterns, both Jacoby and Texas completions,
convention-off signoffs and natural game placement, both minor invitations, public
reply meanings, historical force satisfaction, opposing interference and unsupported
slam boundaries. Direct invitation thresholds remain unchanged. Two existing natural
NT advances now continue through West's decline or fitting-honor acceptance; two
new complete deals teach a maximum 2NT acceptance and convention-off natural major
game. All preceding calls qualify under their required agreements. The Stayman and
Jacoby setup deals stop at East's advance because South's subsequent response to an
artificial advance is a deliberate scope boundary; focused cases test the quiet +7
replies without claiming that every synthetic setup call qualified.

Shared natural 1NT advance checks also exercise direct-overcall two-major transfer
selection with 6 through 10 HCP under both opening ranges. Each complete setup
auction qualifies, and the checks verify both weak choices, the preferred
invitational/game-going transfer, and the actual selective suppression evidence.
Two complete sandwich practice auctions teach the voluntary major invitation and
natural game placement after a constructive two-level raise; an extended takeout
Double practice auction teaches advancer's free Pass after opener acts again.

Seven `overcall-simple` practice deals fix North's opening hand and East's overcall hand,
with North dealer. The 15-HCP seven-diamond regression deal establishes that 17 HCP is the maximum
for simple suit overcalls even when length-adjusted points exceed 17, while 18+ HCP hands are
reserved for the strong-double treatment. Two `overcall-takeout-double` deals distinguish the
ordinary 13+ shortage-point double with three cards in every unbid suit from the 18+ HCP exception
that does not require that shape. These are takeout rather than penalty doubles;
follow-on advances and selected doubler rebids are covered in separate families.
General penalty doubles are not modeled. The bucket supplies the recorded opening as setup.
Shared call-availability checks occur before refinement; 153 competitive-boundary checks protect
stage assignment after suit overcalls or Doubles and an eight-point responder whose one-level
heart response is obstructed. A negative Double and stopper-qualified 1NT
provide alternatives in that example.

Two natural `1NT` overcall deals require 15-18 HCP, balanced shape, and a stopper in the
opponent's suit (A, Kx, Qxx, or Jxxx approximation); a separate boundary check excludes
1NT without a stopper. Four preemptive-jump deals exercise six-card two-level, seven-card
three-level, and eight-card four-level natural jumps, with an explicit non-jump rejection.

Six `overcall-weak-two-defense` deals cover direct defense to opposing weak 2D/2H/2S openings:
natural economical suit overcalls, the ordinary 13+ shortage-point takeout Double with 3+ cards
in each unbid suit, the existing 18+ HCP strong-hand Double exception, and natural 2NT with a
stopper. Two family-level checks require a stopper for 2NT and a good 6+ card suit when a natural
overcall must start at the three level. Advancer continuations after natural two-level overcalls
and takeout Doubles reuse the ordinary advancing rules. Five `overcall-weak-two-2nt` deals exercise
the selected systems-on continuation after a natural 2NT overcall: Stayman, Jacoby, Texas, natural
3NT, and a natural major signoff when transfers are off. The overcaller answers Stayman and completes
the modeled transfers when opener also passes; two family-level checks stop those convention replies
after either opponent competes.

Six `overcall-dont-1nt` deals exercise the compact DONT defense to an opposing strong 1NT:
Double with a one-suited club/diamond/heart hand; 2C/2D/2H with the named lower suit plus one
higher suit; and natural 2S with a one-suited spade hand. The same deals continue through the
basic advancer pass-or-correct action and, where needed, the first modeled overcaller rebid after
opener also passes. Six family-level boundary checks enforce the 7-HCP floor, modeled 5-4-or-
better shape, direct strong-1NT context, and the decision to stop after responder or opener
interference. Game inquiries, balancing-seat DONT, and stronger-spade distinctions are omitted.

Four shared partner-of-1NT interference deals exercise the same natural treatment in both roles:
responder after a 1NT opening and advancer after a natural 1NT overcall. They cover weak Pass, a
good natural two-level suit, natural 2NT with a stopper, and the 8+ HCP takeout-oriented negative
Double. Five family-level boundary checks verify both auction contexts, turn off ordinary
Stayman/Jacoby/Texas after natural interference, require the NT stopper, and keep this first
treatment limited to two-level suit interference. The executable three-level natural suit and
3NT rules remain selectively unpracticed.

Eleven `advance-one-level-suit-overcall` deals fix North's opening, East's natural
one-level suit overcall, and West's advance after South passes. They cover constructive
3-card raises, preemptive 4-card jump raises, the 6-support-point overlap, a forcing
support cuebid, natural 1NT/2NT with a stopper, nonforcing one-level new suits, and
forcing economical two-level new suits. Eight boundary checks keep this responder-Pass family
out of unsupported responder-action and overcall auctions and reject 1NT without a stopper.
Eleven `advance-two-level-suit-overcall` deals cover 7-10 support-point simple raises,
11+ forcing support cuebids, 11-13 balanced 2NT with a stopper, 10+ HCP forcing economical
new suits at two, and 12+ HCP forcing economical good new suits at three. Two of the deals
exercise the same rules after a weak-two opening. The same boundary family rejects responder
actions, jump overcalls, and natural 2NT without a stopper. Strong jump-new-suit advances remain outside this selected treatment. Later overcaller
continuations are modeled in separate, intentionally limited families; Pass is explicit where taught.

Fifteen `advance-takeout-double` deals cover cheapest-level suit selection, the guarded
three-card fallback, invitational jumps, strong cuebids, and natural notrump. Four weak-two
examples reuse the same rule family. Without Lebensohl, a direct three-level suit after a
weak-two Double may contain 9-11 points when bidding space does not permit an invitational
jump; 2NT uses 11-12 HCP and 3NT uses 13-15 in that context.

Fourteen `advance-jump-overcall` deals exercise explicit Pass after two-, three-, and
four-level jumps; preemptive three-level raises, conservative four-level minor raises,
major game with sufficient fit and support points, and economical forcing new suits with
12+ HCP and honor quality. Separate boundary checks exclude ordinary overcalls, responder
interference, unsupported higher openings, artificial 2NT inquiries, five-level raises,
weak new-suit honor quality, and insufficient strength. This explicit Pass is limited to
jump-overcall advances; there is still no general inferred-Pass mechanism.

Eighteen responder-raise advancing deals cover the opening side's simple raise after a natural
one- or two-level suit overcall or takeout double. They exercise explicit Pass, natural support
raises, strong cuebids, natural new suits, and the deliberately narrow responsive-Double treatment.
The two-level-overcall branch raises the responsive-Double floor to nine length points and omits
game-level weak jump raises. Seventeen boundary checks keep these rules out of Pass, new-suit,
1NT, jump-overcall, and higher-raise auctions.

Fifteen responder-natural-action advancing deals cover an economical new-suit response or natural
1NT response after a natural suit overcall or takeout double. They exercise explicit Pass, support
after one- and two-level suit overcalls, strong cuebids, and economical natural new suits through
the three level. Twelve boundary checks keep this family out of responder Pass, raises, artificial
calls, jump responses, and unrelated intervention families.

Nine negative-Double advancing deals cover responder's artificial Double after a natural one- or
two-level suit overcall. They exercise Pass, constructive and preemptive raises, strong support
cuebids, natural notrump, a clear side suit not normally implied by the Double, and a 10+ HCP
strength-showing Redouble when no clearer descriptive call fits. Two takeout-Redouble deals cover
the deliberately narrow weak escape after responder shows strength: choose an economical unbid
suit, allowing the existing three-card fallback only when no four-card unbid suit exists. Eleven
boundary checks keep these rules in their exact auctions, exclude implied suits and jump escapes,
and enforce the modeled strength limits. Stronger runout and penalty-oriented decisions remain
outside the trainer.

Nine `response-after-suit-overcall` deals fix North's opening, East's actual natural
non-jump suit overcall, and South's response. They cover negative Double, an artificial
support cuebid, retained economical single raise, weak true jump raise, four-card
one-level major, minor-suit cuebid, natural stopped 1NT, natural forcing two-level
new suit, and game-forcing three-level nonjump new suit. Competition
boundary checks distinguish true jumps from nonjumps, forbid old jump-shift meanings
on an opponent-suit cuebid, block 1NT without a stopper, and prevent the ordinary
limit-raise meaning from leaking after a preemptive jump.
The nine practice deals fix all four hands without duplicate cards;
the opening and overcall in each setup are independently required to qualify.

Four `response-after-1nt-overcall` deals check good six-card nonforcing two-level suits
(including `1C-(1NT)-2D`, whose cheapest level must be measured above the overcall),
an unchanged simple raise, and a weak three-level jump raise. Ordinary penalty Doubles and
unagreed 2NT treatments remain excluded. The Jordan 2NT explanation now explicitly notes
that shortage points can bring a hand below 10 HCP to the required 10 support points.

Nine `response-after-jump-overcall` deals exercise limited Pass with eight HCP,
forced-up economical three-level raises, forcing economical new suits at two and three,
negative Doubles at both supported levels, game-going major-support cuebids, natural
2NT/3NT with an opponent-suit stopper, and a constructive major-game raise. The
setup of each deal requires the actual opening and jump overcall to qualify on the
fixed physical hands; a separate boundary check suppresses weak game raises after
four-level jump interference. The negative-double rules are informational only.

Twenty-five existing notrump response deals were extended through opener's next call and **moved**,
not copied, into the `nt-1nt` and `nt-2nt` opener-rebid dropdown buckets. Two existing minor-raise
response deals are likewise moved into the new `minor-raise` opener-rebid bucket, and five new
minor-raise comparison deals exercise the remaining strength and distribution cases. Four dedicated
`minor-2nt` deals exercise the natural invitational 2NT decision at 12, 13, 14, and stronger HCP.
The existing direct minor 3NT response and preemptive major game-raise deals are moved into their
opener-rebid buckets, while three new comparison deals exercise quantitative 4NT and the direct
major 3NT game choice. Five dedicated `major-jacoby-2nt` deals exercise shortness, a good side suit,
and the minimum/medium/strong no-shortness rebids. Earlier-stage opening and response assertions
continue to run after a deal moves to a later bucket.

These are selected meaningful variations represented in the corpus, not an inventory of every
condition inside each rule or refiner.

| Tested distinction | Where to find the deals | Recorded expectations |
| --- | --- | --- |
| Opener after a simple minor raise | `minor-raise` | Pass and three-minor invitation retain 12–16 and 17–18 length-point ranges.  3NT needs 19+ length points and the ordinary or quiet long-minor NT requirements.  Five of the minor needs 16–21 HCP, 21+ shortage points, nine guaranteed trumps and shortness. |
| Opener after a minor limit raise | `minor-raise` | Pass retains the 12–13 length-point minimum.  3NT needs 14+ length points and the NT requirements; five of the minor needs 13–21 HCP, 18+ shortage points, nine guaranteed trumps and shortness. |
| Minor-raise NT suitability | `minor-raise`, both 3NT families | Ordinary shape and outside protection are required; a protected seven-card AKQJ-headed minor is a quiet-auction exception.  Unprotected extreme shape receives minor-game or judgment guidance instead of automatic 3NT. |
| Natural `1m-2NT` invitation | `minor-2nt`, four opener-rebid deals | Responder shows 11–12 HCP, balanced shape, and no four-card major.  Opener declines with 12–13 HCP; acceptance with 13–21 HCP requires NT suitability.  The 16-HCP 3-2-2-6 hand exercises the permitted partial Qx holding. |
| Natural `1m-3NT` game placement and quantitative slam try | `minor-3nt`, two opener-rebid deals | An ordinary opener can Pass responder's balanced 13-15 HCP 3NT signoff. With 18-21 HCP, quantitative 4NT also remains available ahead of Pass as a judgment-based small-slam invitation rather than Blackwood. |
| Direct flat `1M-3NT` game response | `major-game-response`, two 3NT deals | The chosen direct 3NT treatment shows 13-15 HCP, 4-3-3-3 shape, and exactly three-card support. Opener therefore has a known 5-3 major fit: 4M ranks ahead of Pass; with 18-21 HCP, quantitative 4NT is inserted between them. |
| Preemptive `1M-4M` response | `major-game-response`, moved weak game-raise deal | The direct five-card-support game raise is a natural signoff. Opener Passes; exceptional slam exploration remains outside this rule family. |
| Natural game invitations after 1NT | `nt-1nt`, paired minimum, middle, and maximum hands under both 15-17 and 16-18, including natural bidding without conventions | Over either 1NT range, opener declines `2NT` with minimum HCP, accepts with maximum HCP, and keeps both Pass and `3NT` at the middle HCP; selected boundary deals eliminate the unavailable alternative. The 15-17 no-conventions invitation retains its unbalanced response rule and now tests acceptance by a 17-HCP opener. |
| Quantitative 4NT after 1NT | `nt-1nt`, minimum/middle/maximum hands under both 1NT ranges | Minimum opener passes; maximum bids `6NT`; at the middle HCP both remain valid judgment alternatives. Recorded calls use quantitative, not Blackwood, response rules. |
| Quantitative 4NT after 2NT | `nt-2nt`, paired 20- and 21-HCP openers | With 20 HCP, opener declines with Pass. With 21 HCP, both Pass and `6NT` remain qualified, with Pass presented first because responder can have only 11 HCP and slam depends on working honors and likely tricks. |
| Stayman replies after 1NT | `nt-1nt`, three extended Stayman deals and one additional four-heart opener | A 15-17 opener denies a four-card major with 2D, shows hearts with 2H, or shows spades with 2S. With both majors opener shows hearts first. Unselected replies are eliminated. |
| Stayman replies after 2NT | `nt-2nt`, one extended Stayman deal and two additional opener shapes | The same three outcomes appear one level higher as 3D/3H/3S, including both four-card majors and spades without hearts. |
| Ordinary Jacoby and Texas completion | `nt-1nt` and `nt-2nt`, two Jacoby and two Texas deals each | Transfer completion occurs at the appropriate level for both openings; Pass is eliminated when a transfer is forcing. Texas on/off remains an explicit agreement distinction. Superaccepts are not modeled. |
| Natural notrump and major signoffs | `nt-1nt` and `nt-2nt`, 3NT, natural 4M with Texas off, 6NT, and weak 2H with Jacoby off | Opener passes responder's selected natural signoff. In contrast, when Texas is enabled after 1NT-4H, opener must bid 4S, not Pass. |
| Natural 2NT opening shapes and strengths | `response-2nt-opening` and `nt-2nt`, all 2NT-response deals | Every new response deal asserts the ordinary balanced 20-21 HCP opening; the selected openers include 20-HCP 4-3-3-3 and 5-3-3-2 hands and a 21-HCP 4-4-3-2 hand. Selected deals eliminate fallback convenient-minor openings. |
| No-convention natural minors after 2NT | `nt-2nt`, natural 3C and 3D deals | With 10+ HCP, an unbalanced 5+ minor, and no preferred major route, 3C is natural/game-forcing when Stayman is off and 3D is natural/game-forcing when Jacoby transfers are off. The natural minor suppresses the generic 3NT fallback; opener returns to 3NT as the basic continuation. |
| Pass versus 3NT after 2NT | `response-2nt-opening` and `nt-2nt`, 3- and 4-HCP hands plus no-convention unbalanced six-club hand | Pass qualifies with 0-3 HCP regardless of shape; with 4-10 HCP and no void, 3NT is the ordinary fallback when no better suit response applies, including an unbalanced no-convention hand. This treatment is not forced into the 25-combined-HCP guideline. |
| Weak major transfers versus Pass | `response-2nt-opening` and `nt-2nt`, paired zero-HCP six-heart hands and the two-HCP five-spade hand | With Jacoby on, weak major transfers displace Pass; with Jacoby and Texas off, the identical zero-HCP six-heart hand may Pass. |
| Stayman preference after 2NT | `response-2nt-opening` and `nt-2nt`, 4-HCP four-heart and 7-HCP six-heart/four-spade hands | 3C Stayman qualifies with a four-card major; six hearts with four spades use Stayman rather than the heart transfer. |
| Two five-card majors after 2NT | `response-2nt-opening`, 3- and 4-HCP 5-5 major hands | At 3 HCP, both 3D and 3H transfers remain available; at 4 HCP, 3D remains and 3H is eliminated. |
| Texas on and off after 2NT | `response-2nt-opening` and `nt-2nt`, paired six-heart and six-spade five-HCP hands | The same hands use Texas 4D/4H when enabled, or natural 4H/4S when disabled; the slower Jacoby route is eliminated in game-placement cases. |
| Texas game placement versus Jacoby slam exploration | `response-2nt-opening`, six-heart 10- and 11-HCP hands | At 10 HCP, Texas 4D is the game route; at 11 HCP, ordinary 3D Jacoby keeps bidding room and Texas 4D is excluded. |
| Natural three-level major and notrump slam decisions | `response-2nt-opening` and `nt-2nt`, natural 3H/3S without Jacoby, balanced 11-HCP 4NT, and balanced 13-HCP 6NT | A natural 3M is game forcing without transfers; opener chooses 3NT with two-card support and 4M with 3+. Quantitative 4NT invites slam, whereas 13 balanced HCP place the contract in 6NT. Rare Gerber, forcing 5NT, and direct 7NT have no dedicated deals. |
| Balanced 1NT-response point boundaries under both opening agreements | `response-1nt-opening`, paired 7-HCP and 9-HCP boards plus the 6-HCP 16–18 Pass | The same 7 HCP passes over 15–17 but invites over 16–18; the same 9 HCP invites over 15–17 but bids 3NT over 16–18. Six HCP still passes with the stronger opening. |
| Stayman threshold under 16–18 | `response-1nt-opening`, paired 7-HCP four-heart boards | An otherwise identical balanced hand qualifies for Stayman over 16–18, but passes over 15–17; the weaker 15–17 Stayman is explicitly excluded. |
| Two five-card majors under 16–18 | `response-1nt-opening`, 8- and 9-HCP equal-major boards | The adjusted invitational case selects the heart transfer `2D`, while 9 HCP selects the spade transfer `2H`; the other transfer is eliminated in each case. |
| Game-only major route under both ranges and Texas settings | `response-1nt-opening`, one 9-HCP six-heart hand played three ways | At 16–18 with Texas on, `4D` qualifies; Texas off selects natural `4H`. At 15–17 the identical hand instead starts with Jacoby `2D`. |
| Six-card-minor invitation with stronger 1NT opening | `response-1nt-opening`, 7-HCP six-club hand | Natural `3C` qualifies with 7 HCP over 16–18. The evaluator now requires a 6+ card minor with at least two of A/K/Q; an unbalanced `2NT` invitation can also qualify when both Stayman and Jacoby are disabled. |
| Quantitative and direct small-slam threshold changes | `response-1nt-opening`, paired balanced 15-HCP boards and direct 6NT 17-HCP board | Fifteen HCP bids `3NT` over 15–17 but invites with quantitative `4NT` over 16–18; 17 HCP bids direct `6NT` over 16–18. |
| Major slam-interest versus Texas at the adjusted boundary | `response-1nt-opening`, paired 15-HCP six-heart boards | A direct `3H` with 15 HCP expresses slam interest over 16–18, while the same hand takes the Texas `4D` game route over 15–17; lower-level Jacoby is eliminated. |
| Natural responses to a 15–17 1NT opening | `response-1nt-opening` and `nt-1nt`, weak balanced, invitational, and game-going hands | All three natural response ranges qualify under their recorded rules, with selected neighboring levels eliminated. Each deal also asserts the ordinary 15–17 opening. |
| Ordinary Stayman and 5–4 major Stayman preference | `nt-1nt`, four-heart and five-heart/four-spade hands | Stayman qualifies with at least four cards in a major; with five hearts and four spades, both Jacoby transfers are eliminated. |
| Weak Jacoby transfers and 5–5 major strength ladder | `response-1nt-opening` and `nt-1nt`, weak single-major and three equal-five-major cases | Weak five-card hearts and spades displace Pass; weak 5–5 retains both transfers, 8–9 HCP retains only the heart transfer, and 10+ HCP retains only the spade transfer. |
| No-convention natural responses after 1NT | `response-1nt-opening` and `nt-1nt`, natural 2H, 2S, 2NT, and 3S hands | With Stayman and Jacoby both off, natural weak two-level major signoffs, an unbalanced 8-HCP 2NT invitation, and natural forcing 3S qualify. The strong five-spade hand excludes natural 3NT. |
| Texas off, with Stayman and Jacoby on | `response-1nt-opening` and `nt-1nt`, natural 4H and 4S paired with existing Texas-on hands | The identical six-card-major hands use natural 4M when Texas is off, and artificial Texas 4D/4H when Texas is on. In either case, the game-only route suppresses ordinary Jacoby. |
| Six-four majors and direct major slam interest | `response-1nt-opening` and `nt-1nt`, six-heart/four-spade Stayman and strong six-heart 3H hands | Stayman wins over the heart transfer on a six-four major hand; with 16 HCP, six hearts, and no other four-card major, direct 3H expresses slam interest and removes ordinary Jacoby. |
| Texas transfers versus ordinary Jacoby | `nt-1nt`, six-heart and six-spade game hands | Four-level Texas transfers qualify under the active agreement and eliminate the lower-level Jacoby alternative. |
| Natural invitations with a six-card minor | `response-1nt-opening` and `nt-1nt`, club/diamond invitation hands plus a bad-suit counterexample | Both 3C and 3D require invitational HCP, 6+ cards, and at least two of A/K/Q. Opener bids 3NT with a top honor in responder's minor and otherwise Passes; a six-card suit with only one top-three honor falls back to the ordinary 2NT invitation when conventions are off. |
| Quantitative 4NT after 1NT | `response-1nt-opening`, balanced 16-HCP hand | Quantitative 4NT qualifies as a small-slam invitation rather than a game-going 3NT response or ace-asking Blackwood. |
| Five-card-major 1NT upgrade under 15–17 and 16–18 | `opening-bids`, paired upgrade-enabled and disabled deals for each range | Balanced 14-HCP hearts and 15-HCP spades show both `1NT` and the major with the upgrade on, `1NT` first; with it off, only the major survives. |
| Equal five-card majors at the Guideline of 20 boundary | `opening-bids`, 10-HCP 5-5 major deal | Both `open-five-card-major` and `open-guideline-of-20` support `1S`, and `1H` is eliminated. |
| Strict balanced-hand requirement for natural 1NT | `response-major-opening`, flat weak responder after `1H` | The 15-HCP opener's 5-4-2-2 shape permits `1H`, but excludes `1NT` even though it meets the normal HCP range. |
| Three-card versus four-card minor opening ties | `minor-one-level-new-suit`, first deal; `minor-two-over-one-new-suit`, third deal | With 3-3 minors, `1C` qualifies and `1D` does not; with 4-4 minors, `1D` qualifies and `1C` does not. |
| Equal four-card versus equal five-card majors after `1C` | `response-minor-opening`, equal-major deals | Both majors survive; `1H` precedes `1S` with 4-4, while `1S` precedes `1H` with 5-5. |
| Four- and five-card unequal majors after `1C` | `response-minor-opening`, five-heart/four-spade deal | The longer `1H` survives; the shorter `1S` is eliminated, not merely ranked second. |
| Longer diamonds alongside four spades after `1C` | `response-minor-opening`, eight- and twelve-HCP five-diamond/four-spade deals | With 8 HCP, prefer `1S` while retaining the longer `1D`; with 12 HCP, retain `1S` but eliminate `1D`. |
| Bypassing a minor raise for a major after `1D` | `response-minor-opening`, four-diamond/four-spade deal | `1S` qualifies with 8 HCP and the otherwise available `2D` minimum raise does not. |
| Three-card-minor fallback with game-forcing major support | `response-major-opening`, three-card-spade-support fallback deal | With 13 HCP, three spades, four hearts and 3-3 minors, both `2C` and `2D` qualify; `2H` does not. |
| Forcing `1NT` equal-minor fallback | `major-1nt`, five-spade/equal-three-card-minor deal | The minimum opener manufactures `2C` instead of `2D` under forcing `1NT`. Existing deals independently test passing a flat minimum under non-forcing `1NT`. |
| Third-audit awkward natural rebids | Focused checks in `tests/rule-tests.ts` | Forcing `1NT` permits a two-card `2C` only after no ordinary rebid is available, with six-card responder support needed to guarantee a club fit; a constrained five-card minor repetition honors a forcing one-level response when no natural minimum rebid works. Very strong six-card-minor openers without a modeled descriptive rebid receive scope guidance rather than an expanded invitational jump repeat. A balanced 11-HCP convenient-minor hand is not opened from length points alone. |
| Competitive strong responder coverage | Focused threshold, explanation, public-force and stage-isolation tests; three full-deck practice examples | Separate 16-HCP 3NT exception preserves ordinary NT ranges and forcing alternatives; strong unresolved suit/jump overcalls receive boundaries. Selected direct negative-Double minimum rebids permit natural 3NT; economical 2/1 diamond support survives unchanged sandwich interference. Preserve five-card competitive suit requirements, ordinary negative Double and public short-minor interpretation. |
| Exceptional strong support and natural minor continuations | Focused judgment-boundary tests and responder-rebid practice deals | No automatic Blackwood when the selected support agreements offer no forcing response; preserve Jacoby and natural alternatives. Quiet minor-suit repeats/raises support natural 3NT with ordinary balanced game values and both major stoppers. 2/1 1D–2C–2D–3D shows a guaranteed fit without limiting strength. |
| Exceptional three-card minor responses | Minor response and responder-rebid practice buckets; focused qualification tests | Unpassed 13+ HCP, exactly three unbid-minor cards, no four-card major and no ordinary direct NT response. Preserve public forcing meanings and normal opener support, and verify natural NT game placement and noncontradictory explanations. |
| Strong natural responder continuations | Standard and 2/1 responder-rebid practice buckets; focused threshold tests | Original 17-HCP four-club response continues with Standard 3NT or forcing 2/1 2NT. Standard uses public opener strength to identify possible NT slam; descriptive 2/1 2NT, six-card repetitions and slow major raises retain their lower requirements without upper strength ceilings. Direct game-placement ranges are unchanged. |
| Natural 1D–2C club response and rebids | Minor response and opener-rebid practice buckets; focused threshold tests | Ordinary 2C needs four clubs and 11+ Standard or 13+ unpassed 2/1 HCP. Normal club raises require four-card opener support, including after sandwich interference. Balanced 15 HCP qualifies for minimum Standard 2NT only under the 16–18 opening NT agreement; exceptional strong diamond openers without a fit receive guidance. |
| Standard two-level response: minimum versus strong diamond opener with a second heart suit | `minor-standard-two-level-new-suit`, first two deals | At 14 HCP / 15 total, repeat `2D` and exclude the `2H` reverse; at 18 HCP / 19 total, `2H` qualifies. |
| Available one-level new suit versus fallback notrump | `major-one-level-new-suit`, first deal; `minor-one-level-new-suit`, first deal | Responder's `1S` leaves no qualifying fallback `1NT` after `1H`; opener's `1S` excludes fallback `1NT` after `1C–1H`. |
| Three-card major limit raise when a one-level new suit is available | `response-major-opening`, `1H–1S` limit-raise deal | Respond `1S` and exclude the `1NT` fallback. |
| Uncontested and competitive `3M` after a simple major raise | `major-simple-raise` six-card invitation and competitive opener rebids | An uncontested voluntary `3M` invites game with 17-18 support points. After a suit overcall or takeout Double, the six-card 12-16-point raise is competitive, not invitational. |
| Four-card major limit-raise acceptance | `major-limit-raise`, four Pass/game boundary deals | Opener revalues with shortage points: 12 declines, 13 keeps both Pass and `4M`, and 14+ accepts. An 11-HCP opener with a singleton demonstrates distributional revaluation to 14 support points. |
| Jacoby 2NT opener descriptions | `major-jacoby-2nt`, five opener-rebid deals | After the artificial game-forcing raise, a three-level new suit shows singleton/void and outranks a four-level good five-card side suit. With no shortness, `4M` shows a minimum through 13 HCP, `3NT` shows 14-15, and `3M` shows 16-21 with slam interest. The side-suit test uses 5+ cards and at least two of A/K/Q/J. |
| Weak jump-shift response and opener Pass | `response-minor-opening`, `response-major-opening`, and `jump-shift` | A weak single jump uses a 6+ suit with 4-7 HCP; after a major opening, three-card support suppresses the weak jump shift. In the opener-rebid bucket the normal continuation is Pass. |
| Strong jump-shift one-suiter versus 5-5 fallback | `response-minor-opening`, `response-major-opening`, and `jump-shift` | A strong jump shift requires 17+ HCP, a 5+ new suit with at least 5 suit HCP, and no second 5+ new suit. With a 5-5 heart-diamond hand after `1S`, natural `2H` precedes `2D` and the strong jump calls are eliminated. |
| Opener after a strong jump shift | `jump-shift`, four opener-rebid deals | Game is already forced. Three-card support raises responder economically and ranks first; otherwise opener can repeat a 6+ opening suit, show a four-card second suit, or rebid notrump with balanced/semi-balanced shape at the cheapest legal level. |
| Weak-two opening and non-forcing raises | `opening-bids` and `response-weak-preempt` | Weak twos use 5-11 HCP, exactly six cards, and the shared good-suit test. With no game investigation, two or fewer trumps Pass; three-card support raises one level; four-card support raises to the four level. Vulnerability and direct game placement remain judgment guidance. |
| Weak-two forcing inquiry and features | `response-weak-preempt`, three 2NT inquiry deals | Guideline of 17 is the rough executable game-interest trigger. A 5-8 minimum repeats the suit; a 9-11 maximum with a side ace/king shows the cheapest such feature; AKQJ in the six-card suit triggers the special solid-suit 3NT message. |
| Forcing new suit after a weak preempt | `response-weak-preempt`, weak-two and three-level-preempt new-suit deals | A good natural new suit below the modeled game boundary is forcing. Opener raises with 3+ support and otherwise returns economically to the preempt suit. |
| Three-level preempt structure | `opening-bids` and `response-weak-preempt` | Three-level preempts use exactly seven cards, the shared good-suit test, and less than ordinary one-level opening values. Responder can Pass with no fit, further the preempt with 3+ support, or show a qualifying forcing new suit; playing-trick-only game calls remain guidance. |
| Strong artificial 2C responses | `response-strong-2c`, immediate positive and waiting-response deals | `2D` is an artificial waiting response with no minimum strength or shape requirement. With about 8+ HCP, a good 5+ suit can be shown immediately and a balanced hand can respond `2NT`; the descriptive positive responses rank ahead of waiting while `2D` remains available. |
| Strong 2C opener rebids after waiting 2D | `response-strong-2c`, five opener-rebid deals | Balanced hands show 22-24 with `2NT`, 25-27 with `3NT`, and 28-30 with natural `4NT`. Unbalanced hands show the longest 5+ suit economically; a six-club/five-spade case confirms length beats bid economy, while equal five-card majors select the higher-ranking spades. |
| Shortage points and splinter presentation | `response-major-opening`, `1H–4C` splinter deal | 11 HCP plus three shortage points qualify for the splinter and two natural routes; `4C` precedes `1S` and `2D`. |
| Game-forcing major support with a flat hand | `response-major-opening`, flat 14-HCP `1S` deal | Natural `2D` followed by a raise and direct `3NT` both qualify. |
| Five-card major opener after a forcing or non-forcing `1NT` response | `major-1nt` | Distinct deals exercise the forcing rebid requirement and the non-forcing `Pass` treatment. |
| Standard and 2/1 opener rebids after two-level new-suit responses | The four `*-two-level-new-suit` opener-rebid buckets | Distinct deals exercise different reverse-strength requirements and economical second-suit rebids. |

An *elimination assertion* means a call is absent from the final candidate list for that hand
and auction; it does not claim that the evaluator first generated and then rejected the call.
A *call-order assertion* checks relative presentation preference when both calls legitimately
survive; it does not eliminate the lower-ranked alternative. An expected call/rule pair is a
*positive assertion*: the recorded call must qualify under that specific executable rule.

The minor-raise game-placement checks distinguish ordinary NT distribution, outside
stoppers and doubletons from the quiet seven-card AKQJ exception.  Synthetic cases
verify rejection of voids, insufficient guaranteed fit, a missing top honor and
the competitive long-minor exception, including initial Passes and redistribution
of the other three hands.  Two added complete practice auctions teach the five-five
minor hand with a void and a protected solid long minor; existing seven-card examples
with an unprotected singleton now teach minor game.  Existing competitive examples
use revised hands that qualify for the same recorded calls.

Opener natural 2NT acceptance tests cover quiet, direct and sandwich invitations,
the existing HCP ranges, short and long original suits, Qx, protected and unprotected
singletons and voids, the quiet long-minor exception, and opposing suits introduced
after responder's bid.  The 12 synthetic hands are replayed with and without an
initial Pass and with redistributed other hands (48 checks).  Public natural-signoff
meaning and auction endings are checked even for rejected 3NT calls; evidence is
invariant to other hands.  The existing sandwich minor-2NT exercise now uses revised
cards and continues through advancer's, responder's and sandwich overcaller's Passes.

Defensive natural NT continuation checks cover all nine selected invitation and game-acceptance
rules after partner's natural NT advance.  The 21 synthetic hands are replayed with and without
an initial Pass and with redistribution of the other hands (84 checks).  Cases distinguish
publicly protected shortness from unrelated shortness, Qx from a small doubleton, one unstopped
suit from two, an actual new opposing suit from a negative Double, and an unbalanced weak-two
suit-overcaller acceptance.  Evidence, scope boundaries, public interpretations and ending
behavior are checked without reading partner's private hand.  All existing practice auctions
and qualifying alternatives remain unchanged.

Natural 2NT game-placement checks distinguish an unbalanced nonvoid 3NT fallback from
void hands that require judgment, including weak Pass and preferred Stayman, Jacoby,
Texas and natural minor routes. The 18 synthetic hands are evaluated with and without
an initial Pass and with redistribution of the other hands (72 checks). The tests cover
unresolved five-card majors and voids after Stayman, five-card-major 5-4-2-2 choice of
games after a 2NT transfer, and the unchanged balanced requirement after 1NT. Stored
shape evidence, explanation delivery, public meaning, scope and auction endings are
checked even for privately rejected 3NT. Two existing Stayman practice auctions continue
through 3NT, and a complete semi-balanced transfer exercise uses the existing NT topic.

Strong opener natural 1NT game-placement checks exercise the three selected 20–21 HCP
semi-balanced 3NT rebids and preserve the four 18–19 HCP 2NT invitation rules. Seventeen
synthetic hands with and without an initial Pass and redistribution of the other hands
provide 68 checks of actual protection, public promises, Qx partial protection, later
opposing stoppers, strength and shape, public meanings, boundaries and auction endings.
A quiet reverse remains supported when 3NT lacks protection; the sandwich game-placement
practice auction continues through three independently qualifying Passes.
