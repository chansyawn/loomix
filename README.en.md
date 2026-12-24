# <img src="apps/website/public/logo.svg" width="36" alt=""> Loomix · Planet Tender's Journal

[简体中文](README.md) · English

Planet Tender's Journal is an unofficial wiki and toolkit for **Petit Planet**, with game data and tools available in 15 languages.

[Visit the website](https://loomix.fun/en) · [Help & feedback](https://loomix.userjot.com/en) · [Open data](#using-the-game-data)

## Features

- **Wiki** — Browse items, look up neighbors’ favorite gifts, compare shop prices, and find islet specialties and cooking recipes.
- **Tools** — Plan flower crosses, find hair dye recipes, and calculate fertilizer yields.

## Using the game data

Each language has a complete JSON dataset you can use to build tools, write guides, or analyze the game with AI.

[Download the English dataset](https://loomix.fun/datasets/en.json) · [Other languages and field guide](https://loomix.fun/README.md) · [Release index](https://loomix.fun/datasets.json) · [JSON Schema](https://loomix.fun/datasets/schema.json)

For example, download the English dataset and extract the hair dye recipes.

```sh
curl -fsSL https://loomix.fun/datasets/en.json -o dataset.json
jq '.hairDyeing' dataset.json > hair-dyeing.json
```

Import the fields you need as static data to avoid fetching the dataset at runtime. Check those fields against the latest schema before updating your local copy.

## Documentation

The [development and maintenance guides](README.md#项目文档) are in Chinese.

## License

Loomix dedicates its copyright and related rights in original site content, data, and compilations to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). You may adapt, share, and use this material commercially or for model training. Credit to Loomix (loomix.fun) is welcome and optional. Third parties retain the rights to their game text, images, and other materials, including those in the datasets. Trademark rights are unaffected.

The [MIT License](LICENSE) covers original source code and documentation that the project author has the right to license. It excludes game assets, resource packs extracted from the game client, and the site's name and logo.
