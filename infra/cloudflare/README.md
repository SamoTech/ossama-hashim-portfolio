# Cloudflare infrastructure source

Owner decision (2027-01-01): the deployed `ossama-hashim-router` Worker
source lives here, superseding the earlier deferral of a separate restricted
repository. See `ossama-hashim-router/` for the exact recovered deployed
module (version 25), its non-secret configuration, recovery metadata, and
offline verification. No credentials, bindings, or secrets are stored here —
the Worker has none.

This is source control only. No Worker upload, route change, or origin
change is authorised by this directory; any deploy requires explicit owner
approval and a rollback plan.
