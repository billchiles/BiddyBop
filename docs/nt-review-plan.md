# Remaining natural notrump review

## Strong semi-balanced game placement after natural 1NT responses (Batch 3B)

Reproduce and address the quiet strength-and-shape-only 3NT defect: North holds
S J2, H 32, D AKQJ8, C AKQ7 (20 HCP); South holds S 873, H AK6, D T52,
C 9854 (7 HCP); after 1D–Pass–1NT–Pass both 3C (game-forcing jump shift) and
3NT qualify even though neither hand stops spades. Review the three rules
`opener-rebid-3nt-after-minor-1nt`, `opener-rebid-3nt-after-overcall-natural-1nt`,
and `opener-rebid-3nt-after-sandwich-minor-1nt` for targeted reuse of
`evaluateNtProtection`, keeping their existing strength and shape requirements.

Credit only public stopper promises from a natural competitive 1NT response;
when the opponent introduces a suit after responder's NT bid, opener must have
the actual stopper. A quiet 1NT response does not promise specific stoppers.
Review the related 18–19 HCP 2NT invitations independently before proposing
changes: an uncontested natural 1NT response to a major need not promise balance.
Preserve independent suit actions, e.g. the existing 20-HCP 5-4-2-2 practice
hand with an unstopped club doubleton has a qualifying reverse even if 3NT no
longer fits. Do not invent automatic Pass or alter the general evaluator.

Review public meaning and forcing, downstream turns for accepted and rejected
historical calls, stored qualification evidence, explanation dispatch and
suppressed boundaries before generating code. Keep natural descriptive NT,
strong 2C, 2/1, artificial and slam treatments unchanged absent a specific defect.
Do not expand the modeled auction depth or add conventions in this correction.

## Verification and finish

Use the fresh Batch 3A current-master reference derived from the two available
sandwich archives (original frozen inputs, not historical NT snapshots),
current practice positions, and synthetic NT contexts. The earlier incremental
Batch 1 and 2A NT references are unavailable; do not claim those exact replays.
Capture additional 1NT-response cases for Batch 3B. Compare eligibility and
candidate order, evidence, explanations, public meanings, force, routing and
auction endings for identical histories. Use complete practice deals for permanent
lessons and focused tests for hand thresholds and private-information isolation.
Run rule tests, build, project:stats and verify the tested GitHub tree before
squash merge. Remove this temporary plan when the review is complete; keep
permanent agreements in spec.md and meaningful test coverage in rule-tests.md.
