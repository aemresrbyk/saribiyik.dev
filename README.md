# Portfolio

The website of my projects, live at [saribiyik.dev](https://saribiyik.dev). Each folder is one page you can try in the browser.

| Folder | Page |
|---|---|
| `index.html` | Home |
| `cv/` | CV, also as PDF (`python3 build.py --pdf` prints it again) |
| `bearing-pulse/` | Synthetic bearing signal and the diagnosis rule of [bearing-pulse](https://github.com/aemresrbyk/bearing-pulse) |
| `watt-bench/` | Loss model of [watt-bench](https://github.com/aemresrbyk/watt-bench) |
| `emotion/` | The trained network of [image-process-cnn](https://github.com/aemresrbyk/image-process-cnn) in plain JavaScript |
| `teraryum/` | The simulation of [teraryum](https://github.com/aemresrbyk/teraryum) |
| `wildfire/` | Results and live map of [wildfire-spread](https://github.com/aemresrbyk/wildfire-spread) |
| `shared/` | Layout, languages and line chart |

Run it locally: `python -m http.server 8000`, then open http://localhost:8000.

Every page is in Turkish and English, each at its own address. The English page is the source; the Turkish text is in the `data-tr` attribute beside it.
After a change run `python3 build.py`: it writes the Turkish pages in `tr/`, the tags for search engines, `sitemap.xml` and `robots.txt`.
