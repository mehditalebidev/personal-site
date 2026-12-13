# mehditalebi.dev — personal site

The source of my personal website and portfolio at <https://mehditalebi.dev>. It is a static site on Cloudflare
Workers. A small Node build script makes the homepage and the `/projects/` page from one data file. Some
projects also have their own subdomain Worker in `apps/`.

```
projects.mjs ──► npm run build (build.mjs) ──► public/  ──► Cloudflare Worker (static assets)
apps/<name>/  ──► one Worker for each project subdomain (wrangler.json in each folder)
```

You can use this repository as a template for your own portfolio. Replace `projects.mjs`, the texts in
`build.mjs`, the illustrations in `design/` and `public/`, and the routes in `wrangler.jsonc`.

## Quick start

1. Install Node.js 20 or later.
2. Install the dependencies: `npm ci`.
3. Build the pages: `npm run build`.
4. Serve `public/` locally: `npx wrangler dev`, then open <http://localhost:8787>.
5. Run the browser tests: `npx playwright install chromium`, then `npm test`.

## How it works

Cloudflare serves the checked-in public directory directly. Edit projects.mjs and run `npm run build` to regenerate the homepage and /projects/. Entries with `featured: true` appear on the homepage. Each repo is relative to https://github.com/mehditalebidev. A demo URL makes the title open the demo and adds a separate source link. Leave builtWith unset for unverified work.

The original illustrations are in design. The site uses copies in public and self-hosted Latin variable fonts from Fontsource with their licenses.

Run `npm ci`, `npx playwright install chromium` if needed, then `npm test`. The test uses local files intercepted in Chromium. Set CHROME to use a specific browser executable.

## Project subdomains

The independent Workers in apps each have a wrangler.json. The main portfolio build only changes public. The `sources` folder (not in git) holds local checkouts of the public project repositories, outside the deployed assets. Clone them there before a refresh. For a refresh, review changes in each checkout first. Run npm ci and npm run build inside sources/bike-game, then python prepare-apps.py at the site root. The preparation script keeps Hue Knew solo play local and points ranked play to the existing sign-in origin. It also bundles Last Train Home fonts locally.

Run node smoke.mjs dustline findthecrime character-compass hue-knew last-train-home for local browser checks. Run bash check.sh to click the published links using normal system DNS. Set MOBILE=1 for a phone viewport. Deploy each changed Worker separately with npx wrangler deploy -c apps/<name>/wrangler.json.

The Föhn page in apps/munich-weather is a copy of public/index.html from the clean munich-weather repository. It uses the Marienplatz location. Copy it only from the clean repository.

The reports Worker serves deals and travel. It reads the published Wasmer reports and renders selected fields, with a ten-minute cache. It depends on the existing collectors and their HTML structure. Keep private scoring notes, user preferences and bot credentials out of the web assets.

## Additional subdomains

- Run npm ci in the site root and npm ci followed by npm run build in sources/sortingVisualizer. Run python prepare-web.py in the site root for sorting and sonnenplatz. These deployments bundle their fonts and Three.js locally. The sorting Worker uses SPA fallback for /compare.
- Run python extract-prices.py to update the read-only price functions from the two bot checkouts. The prices Worker serves crypto and rial. It has no Telegram bindings or webhook.
- Run bash measurements/measure.sh for the mapper suites. This uses isolated .NET 10 copies with short BenchmarkDotNet jobs. From sources/CalculatorTestExamples run DOTNET_ROLL_FORWARD=Major dotnet test --logger 'trx;LogFileName=results.trx'. Then run python render-results.py in the site root. The static mappers, generators and calculator-tests sites display a snapshot. Publish only their generated public folders. Never publish raw TRX, CSV, logs or benchmark project directories.

## Project cards

The full index uses public/thumbs/<repo>.jpg or .svg. The homepage shows the same cards for the featured projects only, without filters or search. Keep six featured projects so the grid has full rows. Run node capture.mjs to refresh screenshots of the first twelve visual apps, or pass their repository names to update a subset. Run node covers.mjs to regenerate the other project illustrations. The Million Squares and Föhn screenshots come from their clean local copies, not from the live Workers, so that they show no visitor content or private settings. Use an 8:5 aspect ratio and review the images before deploying. Run npm run build followed by npm test. Run node og.mjs to refresh public/og.jpg, the link preview image.

## Latest five apps

Run python prepare-five.py to refresh the Worker folders for six-degrees, abfahrt, pollen-garden, word-rain and how-long-to-crack from their source checkouts. It looks up the portfolio-wikipedia-results D1 database and creates it if missing. For a new database apply the schema with `npx wrangler d1 execute portfolio-wikipedia-results -c apps/six-degrees/wrangler.json --remote --file sources/six-degrees-of-wikipedia/schema.sql`. Deploy each Worker separately.

Search runs in the browser over the project title, description, technology, repository name and confirmed tags. Each word must match. Search and the selected filter work together.

## Contributing

This is a personal site, but bug reports and fixes are welcome.

1. Fork the repository and make a branch for your change.
2. Make your change. Run `npm test` and make sure that it passes.
3. Do not commit secrets, `.env` files or personal data.
4. Open a pull request. Describe what you changed and why.

For a large change, open an issue first so that we can discuss it.

## License

MIT. See [LICENSE](LICENSE). The fonts in `public/fonts` keep their own licenses (SIL Open Font License).

## Theme, sun and moon

The theme follows the visitor's local time: day from 07:00 to 19:00. The theme button always switches to the other theme. When that theme is the one the clock would show, the site goes back to automatic mode. The sun and the moon are not part of day.svg and night.svg. They are one `.orb` element in each hero, under the landscape layer. site.js sets its height from the local time, and CSS keeps it below the header links. Run node review/orb.mjs <folder> <width> to render the hero at eight times of day.

## About page and page banners

`npm run build` also writes `public/about/index.html`. Its text is in `build.mjs`. Keep it to verified facts. The portrait is `public/mehdi.jpg` (480 × 480, no metadata). The home page has the full landscape. The About, Projects and 404 pages have a short banner: a small copy of the landscape on the right, and the front ridge of the art (`ground-day.svg`, `ground-night.svg`) along the bottom.
