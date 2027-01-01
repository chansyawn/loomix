# {{name}}

> An unofficial multilingual wiki and toolkit for Petit Planet.

Use the data for tools, guides, research or AI analysis. Each download contains the full dataset for one language. No account or API key is required.

## Using the data

1. Choose a language below or look up its `locale` in the [dataset index]({{indexUrl}}). {{downloadNote}}
2. Save a local copy and import the fields you need as static data. For example, `jq '.hairDyeing' dataset.json` extracts hair colors and formulas.
3. Check the [JSON Schema]({{schemaUrl}}) and test your import before updating. For reproducible results, keep the index, guide and schema with the file at `versionUrl` and verify its `sha256`.

## Resources

{{siteLinks}}[Dataset index]({{indexUrl}}) · [JSON Schema]({{schemaUrl}})

## Downloads

- Game version: {{gameVersion}}
- Data revision: {{dataRevision}}
- Resource revision: {{resourceRevision}}
- Dataset format: {{formatVersion}}{{published}}

{{downloads}}

## Data structure

{{sections}}

## Data conventions

Match records by ID across languages within a release. Names can repeat. Verify availability separately for items marked `reference`. Distinguish missing fields, unknown values and empty lists. Check ID uniqueness and resolve references separately from schema validation.

The files include reviewed corrections and contributions from outside the client. Check field descriptions for estimates, player reports and limits on interpretation. In `gameplayTags.tags`, `displayNameSupplemented` marks names supplied by Loomix for the current language. Always follow `parentId` for the hierarchy.

Flower breeding pairs come from player reports. See {{breedingReferences}} for examples. Success rates are unknown, and an unlisted pairing may still be possible.

### Acquisition hints

Read `acquisitionHints` on listed items and on furniture and clothing collections. Each hint belongs to its own entry. Match `sourceId` across languages, keep the given order and allow different IDs to share a label. A null list means no configured hints. A null label leaves the ID available. A card’s hints describe how to obtain the card. Check purchase offers, rewards and recipes separately for the item it unlocks.

### Seasons and rewards

- `themeSeasons` tracks events independently of creature activity seasons. Each entry in `calendar.periods` uses the server’s fixed UTC offset. End times are inclusive. A missing calendar or server means the schedule is unconfirmed.
- Only titles in `limitedTitleIds` require reaching their collection milestone before the season ends. Look up reward IDs in `catalog.items` or `catalog.rewardDisplays`.
- For neighbor keepsakes, `cost.quantity` of zero marks a pass reward included with the regular reward at that rank. A null `repeatCost` means there is no repeat offer.
- To find a season’s neighbor keepsakes, follow its `neighborIds` and match each keepsake’s `cost.itemId` to the season’s `currencyItemId`. Check `wonderKeepsakes` and `milestones` separately.

### Fertilizer preview

These steps reproduce Loomix’s preview. The actual product mix and the game’s behavior at an exact score threshold have yet to be verified.

1. Select the `fertilizerBlend.levels` entry for the player’s `displayLevel`. Use its one-based `level` when checking `unlockLevels`.
2. Use at most `maxIngredients` units. Sum their scores and each effect separately, counting repeated units. For each effect, divide the sum by its `effectLimits` value and cap the percentage at 100%.
3. Read `output` in descending order. Use the first range whose `scorebar` is **strictly below** the total score. If none qualifies, leave output and duration unknown.
4. Use `minutes` from the first `time` entry whose `max` covers the output range’s upper bound. Leave the duration unknown if no entry covers it.

### Neighbor rewards

Match each entry in `neighbors.rewardEvents` to the corresponding field in a neighbor’s `exclusiveRewards`. The event’s `minBondLevel` is a requirement for that event. Other conditions and delivery paths can apply.

- For `inspoCard`, use `inspoCardIds` for the event pool. Multiple events can share that pool. Follow each card’s `craftingRecipe.productItemId` to its furniture. To list the whole companion set, follow `furnitureCollectionId` to `catalog.collections`. A card can appear in the pool even if its own hint mentions a renovation memo or is missing.
- For `recipe`, use `recipeItemId` for the exclusive recipe card. For `clothing`, use `clothingItemIds`, including confirmed accessories. Empty lists and null IDs contribute no rewards.
- For `titleIds`, find the entry in `neighbors.commonUnlocks` with `unlocksExclusiveTitles` set to true and use its `unlockLevel`. Resolve title parts in `catalog.rewardDisplays`.

### Prices and drops

- A purchase offer marked `currencyFromText` uses the currency named in game instructions. Check `deliveredItemId` and `currencyItemId` separately. For a daily price, `purchasedToday` counts earlier purchases that day, starting at zero.
- Compare Greenmarket buyback prices with the regular sell price of the same crop variant at Glenn’s Goods. Use its `marketPriceRange` for the theoretical range when available.
- For dishes priced by `ingredients`, sum the ingredient sell prices at Glenn’s Goods, accounting for creature star ratings. Multiply by `1 + saleBonusBasisPoints / 10000` from `catalog.cookingMastery` and round the total to the nearest integer. Treat a null base bonus as zero. Use only priced combinations for ranges. Omit the range if any slot has no priced candidates.
- For a single draw, divide each weight by the total for that gathering group or gift box. In `catalog.hangoutGames`, calculate chances separately for each match outcome. Keep different quantities of the same item separate. Omit chances for null weights.
- In `catalog.gathering`, check **all** rewards before estimating chances, even for an unmarked material. Use the full group while cards can still drop and assume special drops do not alter the draw. Repeated draws may depend on earlier results.
- For Inspo Cards from chopping trees, `dailyDropLimit.count` is an inferred daily cap. Matching `groupId` values point to the same configuration. Do not add up the limits or assume how counters are shared, when they reset or how chances change at the cap.
- For mining, `specialDrop: true` applies to that reward in that deposit’s pool. Its effect is unknown. It does not establish a cap or a guaranteed drop.
- Treasure hunting awards a box. Opening it is a separate draw. A card in `giftBox.rewards` has its own ID, distinct from the furniture it teaches.
- For chopping rewards, match a plant’s ID to `itemId` in `catalog.gathering` with `activity == "felling"`. The plant’s `fruitItemId` is separate and can also identify bamboo shoots.

### Hair dyeing

Look up each selected flower in `catalog.items` by its `flowerInputs[].itemId`. Match its `rarity` to `hairDyeing.flowerCosts[].rarity` and use that row’s `quantity`. Up to two different flowers can be combined, with a separate quantity for each. The game displays Dye Inspiration per flower as the rarity-zero quantity divided by the selected quantity, rounded down. Use the configured quantities directly when planning supplies.

To reproduce Loomix’s color matching, use only groups with `unlock.flowerMatchEnabled`. For each key, take the first rule ordered by the group’s `unlock.sort` and then by rule ID.

- A flower with one `colorTags` entry uses it directly. For two entries, look up the unordered pair in `pairTags` and take the rule’s `singleTag`, falling back to `outputTag`. Leave the color unknown if neither is available.
- For one flower, match its resulting color to `singleTag`. For two distinct item IDs, match their colors to `pairTags` in either order. The resulting `groupId` identifies a group of shades. The chance of obtaining a particular shade is unknown.

### Starsea

- Use `displayedCreatureIds` and `displayedSpecialtyIds` to link items to individual islets. A regional `creatureSpawns` entry alone cannot locate a creature on a particular islet.
- Loomix infers the `night` group for `lockedHour` 0 and `regular` for 12. It selects groups containing a listed creature, maps landing levels 1–3 to the corresponding tiers and reuses tier 3 for level 4. Divide each weight by the full group total for its tier, including creatures with vignette requirements. These shares do not establish actual spawn rates.
- Infer flower colors from `starsea.flowerSpawns` only when the islet lists all three colors of a single species and has three or four landing levels. The fourth level repeats the third color.
- Mining rewards are in `catalog.gathering`. The deposit pool for each islet is unknown.

### Area load

`areaLoad` gives the base load of a placed or growing entity. An omitted field means the load does not apply, `null` means the configuration is missing, and `0` is an explicit value. For harvested crops and flowers, look up the plant by `harvestItemId`. The default limit per outdoor area is `construction.areaLoad.defaultLimit` when available.

### Guides and vignettes

- Group consecutive `lifeGuide.pages` by `categoryId` and `groupId`. Read `body` in order and localize key names marked with `key`.
- Match `video` to `assetId` in the release’s `video-inventory.json`. Use the entry’s `sha256` to find `/videos/<sha256>.mp4` on the resource host.
- Use each vignette requirement’s `quantity` for the number to place. Examples illustrate possible arrangements.

## Rights

Loomix dedicates its copyright and related rights in original site content, data and compilations to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). You may adapt, share and use this material commercially or for model training. Credit to {{credit}} is appreciated but never required.

Game text, images and other third-party materials remain subject to their owners’ rights, even when included in a dataset. CC0 does not affect trademark rights.
