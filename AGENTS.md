## Project boundary

This is the production public site that replaced `dragaocareca-site-v1`. Its
repository is independent even though its working directory is nested at
`apps/dragaocareca-site-v2` inside `dragaocareca-ecosystem`.

Run Git, dependency, build, and test commands from this repository. Use the
ecosystem root for changes spanning the API, admin UI, bot, or deployment
repositories.

## Development

Use the scripts declared in the root `package.json`:

```bash
npm run dev
npm run check
npm run build
```

The portal and its nested `site/` application can be checked together with
`npm run verify:portal`. Astro does not provide the previously documented
`--background`, `stop`, `status`, or `logs` commands; use normal shell process
management if a background development server is required.

Never commit `.env`, PocketBase runtime data, credentials, generated build
output, or deployment secrets.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
