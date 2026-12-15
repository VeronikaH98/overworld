/**
 * config.js — settings, games (themes) are listed in styles/index.json.
 *
 * layers: one entry per map layer, drawn in this order (first = bottom); the id is also the
 * style file name: styles/<theme>/<id>.sld
 *   from     tile layers the objects come from (Shortbread schema)
 *   kinds    tile kind -> fclass used in the SLD ('*' = every other kind); unlisted kinds are left out
 *   minZoom  shown from this zoom · on  checked at first · desc  tooltip in the layer list
 *   lowZoom  a second tile source for smaller zooms (buildings)
 */
(function () {
  'use strict';

  function same(list) {
    var m = {};
    list.forEach(function (k) { m[k] = k; });
    return m;
  }
  function extend(a, b) { for (var k in b) a[k] = b[k]; return a; }

  window.CONFIG = {

    version: '0.1.0',   // shown in the About card; raise it with each release (MAJOR.MINOR.PATCH)

    // first visit (lon, lat); later the map opens where it was left
    startCenter: [17.1071, 48.1435],   // Bratislava
    startZoom: 15.1,

    wheelZoomStep: 0.2,   // zoom levels per mouse-wheel notch (buttons and + / − keys: 1)

    // below this zoom the OSM basemap shows instead of the game styles (0 = styles at every zoom)
    styleMinZoom: 10,

    tiles: {
      // OpenStreetMap Foundation, free, no key: https://operations.osmfoundation.org/policies/vector/
      url: 'https://vector.openstreetmap.org/shortbread_v1/{z}/{x}/{y}.mvt',
      maxZoom: 14,
    },

    grid: { on: true, until: 8 },   // latitude / longitude grid, gone from this zoom on (equator and meridian stay)

    // easter egg: searching one of the words flies to Null Island (0° N, 0° E)
    //   cheers.at = big glass on the photo (left %, top %, width %); toasts = one toast per line
    nullIsland: {
      words: ['null island', 'krakenko'],
      photo: 'brand/art/null_island_web.png',
      cheers: { glass: 'brand/art/null_island_web_beer.png', at: [53.85, 72.45, 12.96],
                small: { scale: 0.653, shift: [-14, -18.8] }, big: 1.3 },
      toasts: { file: 'brand/art/gis_cartographic_toasts.txt', first: 'Maptastic! Lost coordinates, found friends!',
                at: [43, 47], seconds: 3.2 },
      cutout: true,
      caption: 'Null Island',
      link: { text: 'Follow @life_with_kraken', url: 'https://www.instagram.com/life_with_kraken/' },
      minZoom: 8,
    },

    about: {
      project: 'https://github.com/VeronikaH98/overworld',   // the README there; leave empty to hide the line
      author: {
        name: 'Veronika Hajdúchová',
        line: 'GIS & Cartography | Bratislava · Slovakia',               
        avatar: '',
        links: [
           { label: 'LinkedIn',  url: 'https://www.linkedin.com/in/veronika-hajdúchová' },
           { label: 'Instagram', url: 'https://www.instagram.com/_weva_' },
           { label: 'X',         url: 'https://x.com/weva_hajduchova' },
        ],
        email: { user: 'v.hajduchova', domain: 'gmail.com' },
      },
    },
    search: {   // Photon by komoot: free, no key
      url: 'https://photon.komoot.io/api/',
      lang: 'en',           // 'default' = local names
      limit: 6,
    },

    // shaded relief from Mapterhorn elevation tiles: free, no key
    terrain: {
      url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
      attribution: '© Mapterhorn',
      attributionUrl: 'https://mapterhorn.com/attribution',
      tileSize: 512,
      maxZoom: 16,
      baseZoom: 12,         // the whole world has tiles up to here
      below: 'buildings',
      on: false,
      strength: 0.6,
    },

    layers: [
      {
        id: 'landuse', label: 'Land Use', type: 'polygon', on: true,
        desc: 'Forests, parks, fields and built-up areas',
        from: ['land'],
        kinds: extend(same([
          'allotments', 'cemetery', 'commercial', 'farmland', 'farmyard', 'forest', 'grass',
          'heath', 'industrial', 'meadow', 'orchard', 'park', 'quarry', 'recreation_ground',
          'residential', 'retail', 'scrub', 'vineyard',
        ]), {
          grassland: 'grass',
          village_green: 'grass',
        }),
      },
      {
        id: 'sites', label: 'Sites', type: 'polygon', on: true,
        desc: 'Parking, hospitals, schools, sports grounds, military areas',
        from: ['sites'],
        kinds: extend(same(['parking', 'hospital', 'university', 'college', 'school', 'construction', 'military', 'prison']), {
          sports_centre: 'sports', sports_center: 'sports',
          danger_area: 'military',
        }),
      },
      {
        id: 'natural', label: 'Natural', type: 'polygon', on: true,
        desc: 'Beaches and sand',
        from: ['land'],
        kinds: { beach: 'beach' },
      },
      {
        id: 'desert', label: 'Desert & Rock', type: 'polygon', on: false,
        desc: 'Sandy deserts and bare rock in the game\'s desert colours (off at first: turn it on to see them)',
        from: ['land'],
        kinds: { sand: 'desert', bare_rock: 'rock', scree: 'rock', shingle: 'rock' },
      },
      {
        id: 'water', label: 'Water Bodies', type: 'polygon', on: true,
        desc: 'Lakes, rivers and the sea',
        from: ['water_polygons', 'ocean'],
        kinds: {
          water: 'water',
          river: 'riverbank',
          basin: 'water',
          dock: 'water',
          '*': 'water',             // ocean / sea has no kind
        },
      },
      {
        id: 'waterways', label: 'Waterways', type: 'line', on: true,
        desc: 'Rivers, streams and canals',
        from: ['water_lines'],
        kinds: { river: 'river', canal: 'canal', stream: 'stream', ditch: 'drain', drain: 'drain' },
      },
      {
        id: 'piers', label: 'Piers', type: 'polygon', on: true,
        desc: 'Piers and breakwaters',
        from: ['pier_polygons', 'pier_lines'],
        kindsByLayer: {
          pier_polygons: { '*': 'pier' },
          pier_lines: { pier: 'pier_line', groyne: 'groyne', '*': 'pier_line' },
        },
        kinds: { '*': 'pier' },
      },
      {
        id: 'bridges', label: 'Bridges', type: 'polygon', on: true,
        desc: 'Bridge decks under the roads',
        from: ['bridges'],
        kinds: { '*': 'bridge' },
      },
      {
        id: 'squares', label: 'Squares', type: 'polygon', on: false,
        desc: 'Squares and pedestrian areas',
        from: ['street_polygons'],
        kinds: { pedestrian: 'pedestrian', '*': 'pedestrian' },
      },
      {
        // widths in the style are in metres, so runways grow with the zoom
        id: 'aeroways', label: 'Airports', type: 'line', on: true,
        desc: 'Runways and taxiways',
        from: ['streets'],
        kinds: { runway: 'runway', taxiway: 'taxiway' },
      },
      {
        id: 'buildings', label: 'Buildings', type: 'polygon', on: true,
        desc: 'Buildings — simplified from zoom 13, detailed from 15',
        minZoom: 13,
        from: ['buildings'],
        kinds: { '*': 'building' },
        // OSM tiles have buildings only at tile zoom 14 (= map zoom 15); zoom 13–15 uses OpenFreeMap's
        // simplified ones. Taking OSM's at map zoom 14 too was tried: zooming got 2–5× slower.
        lowZoom: {
          tilejson: 'https://tiles.openfreemap.org/planet',
          tileZoom: 13,
          from: ['building'],
          until: 15,
          attribution: 'OpenFreeMap © OpenMapTiles',
        },
      },
      {
        id: 'tracks', label: 'Service & Tracks', type: 'line', on: true,
        desc: 'Service roads, alleys, field and forest tracks',
        from: ['streets'],
        kinds: { service: 'service', track: 'track' },
      },
      {
        id: 'footways', label: 'Footways', type: 'line', on: true,
        desc: 'Footpaths, cycleways and steps',
        from: ['streets'],
        kinds: { footway: 'footway', pedestrian: 'pedestrian', cycleway: 'cycleway', steps: 'steps', bridleway: 'footway' },
      },
      {
        id: 'roads', label: 'Roads', type: 'line', on: true,
        desc: 'Motorways down to residential streets',
        from: ['streets'],
        linkSuffix: true,   // link=true adds "_link" (primary -> primary_link), like Geofabrik
        kinds: extend(same([
          'motorway', 'motorway_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
          'tertiary', 'tertiary_link', 'residential', 'path',
        ]), {
          trunk: 'primary', trunk_link: 'primary_link',
          unclassified: 'residential',
          living_street: 'residential',
        }),
      },
      {
        id: 'railways', label: 'Railways', type: 'line', on: true,
        desc: 'Railways, trams and metro',
        from: ['streets'],
        kinds: { rail: 'rail', tram: 'tram', subway: 'subway', light_rail: 'subway', monorail: 'subway' },   // subway = metro, drawn only by styles that have a rule for it
        parts: { rail: 'Trains', subway: 'Metro', tram: 'Trams' },   // own switches under the layer (fclass: label)
      },
      {
        id: 'labels', label: 'District Names', type: 'text', on: true,
        desc: 'Names of cities, towns and districts',
        from: ['place_labels'],
        upper: ['name', 'name_en'],   // in capitals
        kinds: extend(same(['city', 'town', 'suburb', 'quarter', 'neighbourhood', 'village']), {
          capital: 'city', state_capital: 'city',
        }),
      },
    ],
  };
})();
