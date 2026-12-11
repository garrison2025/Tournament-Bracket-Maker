# Storage fault tests

The database open request rejects on blocked, denied or eight-second timeout and closes any late connection. Reads and writes resolve only after the transaction completes; synchronous put/clone failures abort rather than hanging. Existing compare-and-save revisions retained. Browser tests inject denied access and quota-like write failure, verify previous revision remains intact, unsaved scores remain exportable, malformed import does not replace project, and retry succeeds. These are simulated faults, not a physical disk exhaustion or forced power-loss test.
