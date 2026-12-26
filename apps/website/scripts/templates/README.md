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
- Match a tutorial's `video` value to `assetId` in the same release's `video-inventory.json`. The entry's `sha256` identifies the encoded file at `/videos/<sha256>.mp4` on the resource host.
- A missing field or an unknown value can mean something different from an empty list.
- Event-linked seasons in `themeSeasons` are independent of creature activity seasons. Each entry in `calendar.periods` uses the named server’s fixed UTC offset. End times include the last second. A missing calendar or server means the schedule is unconfirmed.
- For each season, `limitedTitleIds` lists the titles that require reaching their collection milestone before the season ends. This deadline applies only to the listed rewards.
- Reward item IDs link to listed items or to `catalog.rewardDisplays` for prizes such as titles and actions. A zero first cost marks an additional pass reward for the same tier. A null repeat cost means the tier has no repeat offer.
- Some items exist only to support references. A record’s presence does not guarantee availability in the game.
- For a utility item with a `giftBox`, follow `rewards[].itemId` to the actual reward. A card and the furniture it teaches have separate IDs. Weights are relative to the other candidates in that box.
- Dish sell prices marked `ingredients` depend on the ingredients used. `catalog.cookingMastery` lists the selling bonus at each proficiency level in basis points. A null entry means the client leaves the base bonus unspecified.
- In `catalog.gathering`, `gatherCount` gives the usual hits per deposit or daily harvests per tree. Plant drops also include fruit. Each digging rule has its own trigger. The meteor shower party changes mound spawns for the rest of the day when the party ends.
- Check `probabilityConfirmation` before dividing a weight by its group total. The result applies to a single draw. Label inferred chances as estimates and include the reason. Unresolved groups have null weights. Keep different quantities of the same item separate.
- In `catalog.hangoutGames`, calculate each reward's chance within its own match outcome. Treasure hunting awards a box directly. Opening that box is a separate draw.
- `starsea.islets[].lockedHour` gives the fixed scene time. The value 12 means day and 0 means night. Use the islet’s display lists for direct links to items.
- In `starsea.regions[].creatureSpawns`, divide each weight by the full group total for that tier. Regional candidates help locate possible habitats. Selection by scene time and landing level is inferred.
- `starsea.flowerSpawns` maps each flower collection to three harvested flower IDs in tier order. Infer colors only for islets listing all three colors of a single species with three or four landing levels. The fourth level reuses the third color.
- `starsea.mineralSpawns` gives deposit weights, and `catalog.gathering` gives mining rewards.
- The schema describes file structure. It does not check ID uniqueness or whether references resolve.

## Rights

Loomix dedicates its copyright and related rights in original site content, data and compilations to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). You may adapt, share and use this material commercially or for model training. Credit to [Loomix]({{origin}}/) is appreciated but never required.

Game text, images and other third-party materials remain subject to their owners’ rights, even when included in a dataset. CC0 does not affect trademark rights.
