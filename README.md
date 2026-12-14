<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo_night.svg">
    <img src="brand/logo_day.svg" alt="OVERWORLD" width="280">
  </picture>
</p>

<p align="center">
  <b>Your city as a game map.</b><br>
  Pick a style and go anywhere on Earth.<br>
  <sub>v0.1.0 · early version · work in progress</sub>
</p>

<p align="center">
  <a href="https://veronikah98.github.io/overworld/"><b>Open the map</b></a> ·
  <a href="docs/GUIDE.md">Guide</a> ·
  <a href="CONTRIBUTING.md">Feedback</a>
</p>

![OVERWORLD in the GTA San Andreas style: Bratislava old town and the Danube](docs/images/hero.jpg)

OVERWORLD draws real OpenStreetMap data with colours inspired by the in-game maps of 88 video games:
GTA, Red Dead Redemption, Assassin's Creed, Far Cry, Forza Horizon, Need for Speed, Cyberpunk 2077,
Fallout, Zelda, Elden Ring and many more. Your street, your city, the other side of the world:
it all works, because the map is the real one and only the look comes from the game.

It runs in the browser. There is nothing to install and no account to create.

## What it can do

- **88 styles inspired by video games** (plus two plain ones), switched with one click. The map data is not downloaded
  again when you switch.
- **Search** for a place, street, address or coordinates.
- **Layers** you can turn on and off, reorder and lock: roads, buildings, water, forests,
  railways (trains, metro and trams separately), hill shading, a latitude/longitude grid, and an optional desert and rock layer.
- **Save an image** of the view or a rectangle, up to 3× resolution, with a scale bar, north arrow
  and title. The data sources are always written in the corner.
- **Share a link** that opens the same place, zoom, rotation and game.
- **Day, Night and Neon** looks for the interface, or Auto, which follows the game.
- Works on phones too.

The game styles show from zoom 10 on, where a city fills the screen; further out you see the plain
OpenStreetMap map, so zoom in or search for a city.

![Six of the styles over the same streets](docs/images/styles.jpg)

## How the styles are made

Each style is a folder of plain **SLD** files, one per layer, the format QGIS uses: only colours and
line widths, applied to OpenStreetMap data. The [guide](docs/GUIDE.md) lists the styles and explains
the layers and which OSM features each one contains.

## Feedback

OVERWORLD is still growing. The colours are matched by eye from reference images, so some styles are
closer to the original than others, and a few things may not work everywhere yet. If a game is missing,
a style looks off or something breaks, please tell me: [open an issue](../../issues/new/choose) (there are short forms) or send me an e-mail
(the address is in the *About* card on the map). More in [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it yourself

The site is static (HTML, JavaScript, CSS and SLD files) with no build step: `python serve.py`,
then open http://localhost:8090/.

## Data and credits

| What | Source | Licence / terms |
|------|--------|-----------------|
| Map data | © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | [ODbL](https://opendatacommons.org/licenses/odbl/) |
| Vector tiles | [OpenStreetMap Foundation](https://operations.osmfoundation.org/policies/vector/) (Shortbread schema) | OSMF usage policy |
| Basemap | [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) | OSMF tile usage policy |
| Buildings at zoom 13–15 | [OpenFreeMap](https://openfreemap.org) · © [OpenMapTiles](https://openmaptiles.org) | free to use, with attribution |
| Elevation (hill shading) | [Mapterhorn](https://mapterhorn.com/attribution) | see its attribution page |
| Search | [Photon](https://photon.komoot.io) by komoot | fair use |
| Map rendering | [OpenLayers](https://openlayers.org) | BSD 2-Clause |
| Fonts | Saira Semi Condensed; TeX Gyre Heros (logo) | SIL Open Font License; GUST Font License (`lib/fonts/`) |
| Visit counter | [GoatCounter](https://www.goatcounter.com) | no cookies, no personal data |

The map attribution is shown on the page at all times and is written into every exported image.

The colours were picked by looking at each game's map in reference images: official maps, screenshots
and interactive fan maps such as [mapgenie.io](https://mapgenie.io), [rdr2map.com](https://rdr2map.com),
[pubgmap.io](https://pubgmap.io), [gamepressure.com](https://www.gamepressure.com), the
[Forza Wiki](https://forza.fandom.com) and the [Middle-earth interactive map](https://middle-earth-interactive-map.web.app). Nothing from those sites is included in this repository.

## Disclaimer

**OVERWORLD is a non-commercial fan project.** It is not affiliated with, endorsed by or sponsored by
any game developer, publisher or other rights holder, nor by the websites listed above. All game and book
titles, names and trademarks belong to their respective owners and are used here only to say which game a colour scheme
was inspired by.

**No game content is included.** The repository contains no images, textures, map tiles, icons, logos,
fonts, text or data taken from any game. Each style consists only of colours and line widths, written by
hand as SLD rules and applied to OpenStreetMap data.

If you hold rights to something mentioned here and would like it changed or removed, please
[open an issue](../../issues) and it will be dealt with promptly.

**Not for navigation.** The map is for fun and illustration. OpenStreetMap data can be incomplete or out
of date, and some styles deliberately hide details. The software is provided "as is", without warranty
of any kind (see [LICENSE](LICENSE)).

## Privacy

- No cookies and no sign-in. Your last position, chosen game and layer settings are stored only in
  your own browser (localStorage).
- Visits are counted with GoatCounter, which does not track individuals or collect personal data.
- Text typed into the search box is sent to Photon (komoot) to find places. Typed coordinates are
  handled in the page.

## Licence

The code and the style files are released under the [MIT License](LICENSE).
The logo and artwork in `brand/` are © the author and are not covered by the MIT
License. Third-party libraries and fonts keep their own licences (see `lib/`).
