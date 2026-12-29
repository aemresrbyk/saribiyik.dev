# saribiyik.dev

My personal site, live at [saribiyik.dev](https://saribiyik.dev): my projects, some of which can be tried in the browser, and my CV.

| File | What it is |
|---|---|
| `index.html` | Home |
| `projects/` | List of my projects |
| `cv/` | CV, also as PDF (`python3 build.py --pdf` prints it again) |
| `bearing-pulse/` | Try the diagnosis rule of [bearing-pulse](https://github.com/aemresrbyk/bearing-pulse) |
| `wildfire/` | Map of past fires from [wildfire-spread](https://github.com/aemresrbyk/wildfire-spread) |
| `watt-bench/` | Loss model of [watt-bench](https://github.com/aemresrbyk/watt-bench) |
| `teraryum/` | Simulation of [teraryum](https://github.com/aemresrbyk/teraryum) |
| `selfward/` | Website of the Selfward app |
| `shared/` | Styles, chart, link preview image |
| `build.py` | Makes the tags for search engines, `sitemap.xml` and `robots.txt`, and forwards old addresses (Turkish pages, facial expression project) |

Run it locally: `python3 -m http.server 8000`, then open http://localhost:8000.

After a change run `python3 build.py` and `node tests/test.mjs` (calculations on the pages, links inside the site). GitHub checks both on every push.

The demos copy formulas from their repositories: when `src/models.py` of watt-bench or `src/diagnose.py` of bearing-pulse changes, change the page too.
