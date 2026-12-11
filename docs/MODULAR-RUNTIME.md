# Modular runtime boundary

`site/` and `compartilhado/` produce the public Site/Guild image. `taverna/`
produces the multiplayer Taverna server. They share this Git repository only as
a temporary ownership decision; they do not share a container, image, volume or
Compose dependency.

The Site signs Taverna tickets and reaches the Taverna through the configured
URL and shared secret contract. It must not import the Taverna server process or
mount its data directory.

Each service owns its Dockerfile and immutable image, runtime file, health
endpoint, smoke tests, release state, rollback metadata and CI jobs. Changes to
a shared contract may run both test suites, but deployments remain isolated.

The current gateway in `dragaocareca-deploy` owns ports 80/443 and routes API,
Admin, feed, Site, Guild and Taverna. It remains until every app has an explicit
runtime boundary. The Site V2 standalone runtime under `ops/` is validated on
isolated ports first; public cutover is a later operation that must preserve
the API and feed routes.

The Taverna pipeline now publishes an immutable GHCR image and performs its own
candidate, smoke and promotion stages using `ops/deploy-taverna-bluegreen.sh`.
Its active standalone runtime was validated on the VPS with `/saude` returning
`ok: true`. The public gateway still owns the final domain mapping until the
remaining app runtimes are migrated.
