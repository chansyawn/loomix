# {{name}}

> An unofficial multilingual wiki and toolkit for Petit Planet.

AI agents and developers are welcome to explore, index and retrieve public content. No account or API key is required.

## Resources

- [Website]({{origin}}/)
- [Sitemap]({{origin}}/sitemap.xml)
- [Dataset index with versioned URLs, file sizes and SHA-256 checksums]({{indexUrl}})
- [JSON Schema]({{schemaUrl}})

## Downloads

- Game version: {{gameVersion}}
- Data revision: {{dataRevision}}
- Resource revision: {{resourceRevision}}
- Dataset format: {{formatVersion}}{{published}}

Each link downloads the complete JSON dataset for one language and follows the current release. To reproduce results, save the index and schema together and use the index’s `versionUrl` and `sha256`.

{{downloads}}

## Data structure

{{sections}}

## Data conventions

- Use IDs to follow references and match records across languages within a release. Names may repeat.
- A missing field or an unknown value can mean something different from an empty list.
- Some items exist only to support references. A record’s presence does not guarantee availability in the game.
- The schema describes file structure. It does not check ID uniqueness or whether references resolve.

## Rights

Loomix dedicates its rights in original data and compilations to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). This includes commercial use and model training without attribution.

Game content and other third-party materials remain subject to their respective owners’ rights. Other original site content is available under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) unless otherwise stated.
