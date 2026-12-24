# B.6 · Adapter hardening

[Architecture](README.md) · [Prior evidence](compatibility.md) · [Scenarios](scenarios.md) · [Roadmap](../roadmap.md#system-adapters)

Keep one module, companion and active adapter. Continue Foundry 14 only. Keep the D&D 14.367 minimum in its own policy. Preserve the restriction on 5.3 activities, provisional inspection on unfamiliar stable 6.x minors, manual resolution and existing campaign storage.

## Design

1. Compute the effective checks from version policy, native probes and declared dependencies. Apply the result to discovery, aliases, hooks, validation and diagnostics. Distinguish a missing API from a policy restriction.
2. Classify native and derived activities consistently in D&D inspection, eligibility, targeting and execution. Preserve evidence for uncertain results.
3. Await subject checks before returning eligibility or executing. Separate refusal, uncertainty and human decisions. Revalidate session and relevant document state after waits. Never reserve a resource during inspection.
4. Give Foundry core its own policy. Begin with combat and status operations. Allow a bundled adapter to narrow core availability without granting extra authority. Preserve core-only operation when safe.
5. Keep world launch, GM/player browsers, MCP and cleanup independent of system installation, settings and scenario expectations.
6. Describe pending steps with their decision maker and source. Do not introduce replay, automatic resolution or a continuation service.
7. Report selected active optional modules using a fixed allowlist. Presence alone establishes no conflict. Keep world data and private identifiers out of the report.
8. Test another Foundry 14 installation if locally available. No hosted work, distribution or CoC7 implementation.
