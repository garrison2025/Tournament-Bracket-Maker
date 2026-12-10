# Reproducible draw

Version mulberry32-fy-v1: uint32 seed, Mulberry32 PRNG, Fisher–Yates with rejection sampling. Original ordered roster and seed are persisted only in local project/JSON. Restore validates exact seed order; old backups without draw metadata remain supported. Blank seed generates random uint32 locally; explicit seed permits reproducibility. Manual edits that change the ordered roster discard provenance. Non-cryptographic draw; not an independently certified lottery. Manual drag seeding is not part of this change.
