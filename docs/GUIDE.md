# OVERWORLD guide

*[← Back to the README](../README.md)*

How the map works, which styles it has and what each layer contains.

---

## What you can do

- **Switch between multiple styles** inspired by games and by the maps of Middle-earth (plus two plain styles) with the arrows on the game card, or pick
  one from the list. The map data is not downloaded again when you switch.
- **Search** for a city, street, address or coordinates (`48.1486, 17.1077`).
- **Turn layers on and off, reorder them by dragging, lock them** in place. The order is remembered.
- **Add hill shading** (Terrain) and set its strength.
- **Rotate the map** with Shift + drag; click the compass (or press **N**) to put north back up.
- **Save an image** of the whole view or a rectangle, at 1×, 2× or 3× resolution, with an optional
  scale bar, north arrow and title. Data sources are always written in the corner.
- **Copy a link** to the exact place, zoom, rotation and game, and send it to someone.
- **Choose the look of the interface**: Day, Night, Neon, or Auto (changes with the game).

The game styles show from zoom 10 on; further out the plain OpenStreetMap map is shown, with a note to
zoom in or search for a city (a zoomed-out tile holds a whole region with all its roads, too much to draw
smoothly). On a computer without graphics acceleration the map switches to a lighter drawing mode by itself.

Keep your eyes open while you explore. Not everything on this map is from OpenStreetMap.

### Keyboard

| Key | Action |
|-----|--------|
| `/` | search |
| arrows, `+` `−` | move and zoom (after clicking the map) |
| mouse wheel | zoom in fine steps (0.2 of a level per notch) |
| Shift + drag | rotate the map |
| Ctrl + drag | zoom to a rectangle |
| `N` | north up |
| `E` | export image / share link |
| `Tab` | hide or show the panel |

## The styles

Every style is inspired by the map of the game named, none of them contains anything from the game itself.

| Series | Styles inspired by |
|--------|--------|
| Grand Theft Auto | GTA (1997), GTA 2, GTA III, Vice City, San Andreas, IV, Chinatown Wars, V, V (dark), VI |
| Mafia | Mafia, Mafia: Definitive Edition, Mafia II, Mafia II (city map), Mafia III, Mafia: The Old Country |
| Forza Horizon | Horizon (Colorado), 2 (France & Italy), 3 (Australia), 4 (Britain), 5 (Mexico), 6 (Japan) |
| Need for Speed | Underground, Underground 2, Most Wanted (2005), Undercover, World, Hot Pursuit, Most Wanted (2012), Rivals, Need for Speed (2015), Payback, Heat, Unbound |
| Assassin's Creed | Assassin's Creed, II, Brotherhood, Revelations, III, Liberation, IV Black Flag, Freedom Cry, Rogue, Unity, Syndicate, Origins, Odyssey, Valhalla, Mirage, Shadows, Black Flag Resynced |
| Far Cry | Far Cry 3, 4, Primal, 5, New Dawn, 6 |
| Fallout | Fallout 3, New Vegas, Fallout 4 |
| Red Dead Redemption | Red Dead Redemption, Red Dead Redemption 2 |
| Marvel's Spider-Man | Spider-Man (2018), Miles Morales, Spider-Man 2 |
| Watch Dogs | Watch Dogs 2, Watch Dogs: Legion |
| The Legend of Zelda | Breath of the Wild, Tears of the Kingdom |
| Kingdom Come: Deliverance | Kingdom Come: Deliverance, Kingdom Come: Deliverance II |
| Ghost of Tsushima | Ghost of Tsushima, Ghost of Yōtei |
| The Witcher | The Witcher (Vizima), The Witcher 2: Assassins of Kings, The Witcher 3: Wild Hunt |
| Others | Cyberpunk 2077, Elden Ring, Hogwarts Legacy, Ghost Recon Wildlands, Days Gone, S.T.A.L.K.E.R. 2, Indiana Jones and the Great Circle, Call of Duty: Warzone, PUBG (Erangel), Euro Truck Simulator 2, American Truck Simulator |
| The Lord of the Rings | Middle-earth (parchment map) |

There are also two plain styles of my own, *My Style* and *Base*.

Colours were sampled from reference images of each game's map (official maps, game screenshots and
interactive fan maps such as mapgenie.io, rdr2map.com and pubgmap.io).

## Layers

The map is built from OpenStreetMap vector tiles. Each layer has its own SLD file per style
(`styles/<style>/<layer>.sld`). The tile attribute `kind` is translated to `fclass` (as in Geofabrik
shapefiles), so styles made for OSM data in QGIS work here.

| Layer (file) | Type | `fclass` values |
|--------------|------|-----------------|
| `landuse` | polygon | allotments, cemetery, commercial, farmland, farmyard, forest, grass, heath, industrial, meadow, orchard, park, quarry, recreation_ground, residential, retail, scrub, vineyard |
| `sites` | polygon | parking, hospital, university, college, school, sports, construction, military, prison |
| `natural` | polygon | beach |
| `desert` | polygon | desert (sand), rock (bare rock, scree, shingle). **Off by default.** |
| `water` | polygon | water, riverbank (sea included) |
| `waterways` | line | river, canal, stream, drain |
| `piers` | polygon + line | pier, pier_line, groyne |
| `bridges` | polygon | bridge |
| `squares` | polygon | pedestrian. **Off by default.** |
| `aeroways` | line | runway, taxiway (widths in metres) |
| `buildings` | polygon | building (from zoom 13) |
| `tracks` | line | service, track |
| `footways` | line | footway, cycleway, pedestrian, steps |
| `roads` | line | motorway(_link), primary(_link), secondary(_link), tertiary(_link), residential, path |
| `railways` | line | rail, tram, subway (metro, light rail and monorail; its own switch, off by default in historical and fantasy styles) |
| `labels` | text | city, town, suburb, quarter, neighbourhood, village |

Besides the vector layers there are four more rows in the layer list:

- **Grid**: a faint latitude/longitude grid for finding your way over the sea. It fades out as you zoom in,
  but the equator and the prime meridian stay.
- **OSM basemap**: the standard OpenStreetMap map underneath, with its own opacity.
- **Terrain**: hill shading computed in the browser from elevation tiles.
- **Desert & Rock** (`desert`): sand and bare rock in the game's desert colours. It is off by default
  because rock and gravel are mapped in many places where a desert colour would look wrong
  (mountains, river banks).

Buildings come from OpenFreeMap between zoom 13 and 15 (simplified outlines), and from the OSM tiles
from zoom 15 on. Both are drawn with the same `buildings.sld`.

## Style files

Each style is a folder of SLD files (`styles/<style>/<layer>.sld`), the format QGIS uses. The page reads:

- rules with filters, scale limits
- polygons: fill, opacity, outline; lines: colour, width (pixels or `uom` metres), opacity, dashes, caps and joins.
- simple point marks (circle, square, triangle, star, cross, x, diamond).
- labels from an attribute (font, colour, halo).

It does not read hatched fills, markers along lines, SVG or image markers, expressions,
or data-driven properties. If it meets one of these, it writes a note to the log and draws a simple fallback.

## Credits and licences

See [Data and credits](../README.md#data-and-credits) and [Licence](../README.md#licence) in the README.
