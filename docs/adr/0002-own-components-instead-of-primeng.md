# ADR 0002: Angular CDK and own components instead of PrimeNG

Status: accepted, 2026-12-20. Deviates from section 3 of the specification.

PrimeNG 22 is no longer MIT. Its `LICENSE.md` describes a commercial product with a free Community License
that is limited by eligibility, uses a licence key and has to be renewed every year. Anyone who clones a public portfolio
repository would have to deal with that, and the specification rules out activating services without approval.

We use Angular CDK (MIT) for dialogs, focus handling and overlays, native form controls, and a small set of
own components. The interface needs few complex widgets, and the design is custom anyway.

Consequence: a large data grid or date-range picker would have to be built or chosen separately.
