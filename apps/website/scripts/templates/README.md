# {{name}}

> An unofficial multilingual wiki and toolkit for Petit Planet.

Everyone, including AI agents, is welcome to use the data for tools, guides, research and analysis. Download one complete JSON file for your language instead of scraping individual pages. No account or API key is required.

## Using the data

1. Choose a language below or find its `locale` in the [dataset index]({{indexUrl}}). Save a local copy. The download links follow the current release and may redirect.
2. For large files, extract only what you need before passing data to an AI model. For example, run `jq '.hairDyeing' dataset.json` to get hair colors and formulas.
3. Import the result as static data. The structure changes as the website evolves, so we recommend against fetching these URLs at application runtime. Check the [schema]({{schemaUrl}}) and test your import before replacing a snapshot.

For reproducible results, save the index and schema from the same release, download the selected entry’s `versionUrl`, and verify the file against its `sha256`.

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

{{downloads}}

## Data structure

{{sections}}

## Data conventions

- Use IDs to follow references and match records across languages within a release. Names may repeat.
- For `lifeGuide.pages`, group consecutive pages by `categoryId` and `groupId`. Use `touch` when present for touchscreen instructions, otherwise use `keyboard`.
- A missing field or an unknown value can mean something different from an empty list.
- Event-linked seasons in `themeSeasons` are independent of creature activity seasons. Each entry in `calendar.periods` uses the named server’s fixed UTC offset. End times include the last second. A missing calendar or server means the schedule is unconfirmed.
- For each season, `limitedTitleIds` lists the titles that require reaching their collection milestone before the season ends. This deadline applies only to the listed rewards.
- Reward item IDs link to listed items or to `catalog.rewardDisplays` for prizes such as titles and actions. A zero first cost marks an additional pass reward for the same tier. A null repeat cost means the tier has no repeat offer.
- `areaLoad` gives the base load of a placed or growing entity. A missing field means the load does not apply, `null` means the configuration is missing, and `0` is an explicit value. For harvested crops and flowers, look up the plant by `harvestItemId`. The default limit per outdoor area is `construction.areaLoad.defaultLimit` when available.
- Some items exist only to support references. A record’s presence does not guarantee availability in the game.
- The schema describes file structure. It does not check ID uniqueness or whether references resolve.

## Rights

Loomix dedicates its copyright and related rights in original site content, data and compilations to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). You may adapt, share and use this material commercially or for model training. Credit to [Loomix]({{origin}}/) is appreciated but never required.

Game text, images and other third-party materials remain subject to their owners’ rights, even when included in a dataset. CC0 does not affect trademark rights.
