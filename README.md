# Emoji capacity map

How much of a country's power capacity is clean, and how much is fossil? Pick a country and its blocky outline fills from west to east with emoji, one for each block of generating capacity.

## Run it

It is a static page with no build step. It loads its data with `fetch`, so serve the folder rather than opening the file directly:

```
python3 -m http.server
```

Then open http://localhost:8000. Add a country's ISO code to link straight to it, such as `#CHN`.

## How to read it

- One emoji is worth a round amount that keeps the country to about 150 emoji at most (10 GW for the US, 50 GW for China). Compare countries by their GW figures, not by counting emoji.
- Counts are rounded to the nearest emoji, so very small sources get none.
- Each country uses its latest year without a major gap. A year is skipped if it lacks a source that made up more than 2% of capacity in any of the three years before.
- Capacity is what plants can produce at one moment, not what they generated.
- Outlines are approximate and omit some distant territories. Natural Earth draws Crimea as part of Russia; here it is drawn with Ukraine.

## Update the data

Download the yearly CSV from [Ember](https://ember-energy.org/data/yearly-electricity-data/), then:

```
python3 scripts/extract.py release_generation_yearly_global.csv data/capacity.json
npm install
npm run shapes
```

The US outline is drawn by hand for 133 blocks, in `scripts/shapes.mjs`, so redraw it if the US count changes. The script prints `COUNT USA` when it no longer matches.

## Files

- `index.html`, `style.css`: the page
- `app.js`: the map, key and headline
- `dash.js`: loads the data and redraws on change
- `shapes.js`: generated outlines
- `og-image.png`: link preview image; it and the preview text in `index.html` quote 2025 figures, so refresh both when the data changes
- `data/capacity.json`: generated capacity figures

## Credits

Data: [Ember](https://ember-energy.org/), Yearly Electricity Data, CC BY 4.0, reduced to capacity by country and source. Outlines: Natural Earth, public domain. Charts drawn with [D3](https://d3js.org/) (ISC License).
