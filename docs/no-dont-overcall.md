# BiddyBop — Remaining sandwich mission work

GitHub master is authoritative. The implemented bidding treatments, scope,
architecture and instructional explanation policy are in [spec.md](spec.md).
Follow [code-style.md](code-style.md). Obtain explicit authorization before
executable changes.

## Follow-up instructional consistency review

Perform a targeted review of existing explanations for the
instructional distinction in spec.md, not a second comprehensive rule-by-rule wording
cleanup. Prioritize conservative and deterministic competitive strength, suit-quality and
shape cutoffs; rejected near-threshold calls and cautious Passes; advancing and subsequent
competitive rebids. Review representative generated positive and negative explanations
and shared guidance on both sides of thresholds, spot-check instruction where useful,
and make localized wording improvements without changing bidding behavior unless a
concrete substantive issue is separately approved. Use regression comparison to verify
behavioral isolation; avoid repetitive disclaimers and preserve established partnership
agreements. Include the hand-specific minor-raise explanation: use the actual support length
and partner’s public minimum instead of describing a fixed four-card support hand
when the student has additional trumps. Remove this planning document when the
review and its verified changes are complete.

## Verification and recovery

- Preserve rule IDs, qualifying calls, evidence, public meanings, stage/force
  behavior and ordering except for any separately approved concrete correction.
  Review generated positive and rejected explanations using actual evidence.
  No permanent wording snapshots.
- The original frozen inputs and outputs are in the external
  `biddy-sandwich-frozen-baseline.tar.gz`; the latest incremental outputs and
  corrected replay harness are in
  `biddy-sandwich-batch13-reference-candidate.tar.gz`. For a new chat, reattach
  both archives and a fresh source ZIP matching master. Do not regenerate the
  six input collections. Replay all 7,703 contexts / 108,642 call evaluations
  with the corrected external replay harness (passing board.dealer to force
  functions), compare against the latest incremental reference, and review
  every changed outcome. Keep temporary diagnostic artifacts outside the repo.
- Run build, test:rules (zero failures) and project:stats; verify GitHub CI and
  squash merge the approved small feature branch. Verify the merged master
  tree. If direct Git access is unavailable, apply the exact saved patch to
  master file blobs through the GitHub connector, verify changed blob hashes,
  assemble a single tree/commit, then create the feature branch and PR.
- Update durable guidance in spec.md and testing/statistics docs as appropriate.
  Remove obsolete planning details rather than retaining completion history.
  Retire the temporary regression corpus after the final review.
