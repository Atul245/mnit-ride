# MNIT Ride

Ride a bicycle, walk, play and follow a story around a 3D model of the MNIT Jaipur campus. The clock, sun, moon and weather match Jaipur at the moment you open it. Unofficial student project.

## Run it on your computer

1. Install Node.js 20 or newer from nodejs.org.
2. In this folder run `npm install`, then `npm run dev`, and open the address it prints.

## Put it online

`npx vercel --prod` in this folder. Vercel finds Vite by itself: build command `npm run build`, output folder `dist`. No keys are needed; the weather service is free for non-commercial use.

## Controls

| | Keyboard | Phone |
|---|---|---|
| Pedal, or walk when on foot | W or Up | Pedal / Walk, or the round stick when on foot |
| Brake, then roll back | S | Brake |
| Steer | A, D | Round stick |
| Sprint on the cycle, run when on foot | Shift + W or Shift + Up | Sprint / Run |
| Hop | Space | Hop |
| Park anywhere and walk, or ride again | F | Park / Ride |
| Talk, answer the phone, play, or start what the yellow button says | E | Tap the yellow button |
| Bell, camera, map | B, C, M | Bell, icons, small map |
| Sky over Jaipur (information only) | T | Sky icon |

**Energy.** Running and sprinting use up the yellow energy bar: a full bar is about 13 seconds of running or 20 seconds of sprinting on the cycle. It fills again with time, in about 15 seconds when you stand or roll and more slowly while you walk or pedal. When it is empty you have to wait until a quarter of it is back.

Every game shows its own buttons on the screen. On a computer you can click them or use the keys written on them (arrows or A, D, W, S, and Space). On a phone, use the round stick and the big buttons.

## Things to do

Everything is under **Play**, and also appears as a yellow button when you walk up to it.

**Yellow circles.** Each ground with a game has a glowing yellow circle just inside its entrance: football, cricket, tennis, volleyball, kabaddi and both basketball grounds. Walk or ride into it and a card opens with the games of that ground. It opens once each time you come in. The circles are also on the small map and the big map, and they are hidden during stories and jobs.

- **Story, The Samosa Cup:** six chapters. Nupur phones, a match has to be won, and the loser buys samosas. It takes you through the new games.
- **Story, One Last Week:** eight chapters with Atul, Nupur, Ritu, Mini, Ujjwal and Sudip. You play Atul or Nupur; the other one is your best friend, who leaves on Sunday. Progress is saved in the browser.
- **Story, The Back Seat:** three chapters. Nupur waits at the Vinodini gate and sits behind Atul on the same cycle. You choose where to go: round the campus, Spice Square, the bench on the lawn, or the table by the fountain. You are always Atul in this one.
- **A ride together:** the same, without a story. Talk to your friend, or start it under Games and jobs. Stop to let your friend off.
- **Games, on the campus courts and grounds, at any hour:** cricket (choose 6, 12, 18 or 30 balls), penalties, goalkeeper, volleyball, kabaddi, the 80 metre sprint, tennis and basketball. A card with the rules comes first.
- **Steal the cycle (hard):** take a locked red cycle out of the walled yard of Hostels 6 and 9 and ride it to Ujjwal at Spice Square. Seven guards and five students are around. The coloured area in front of a person is exactly what that person can see. If the notice bar fills they shout, run after you and can catch you, and once you have the cycle a guard follows on a motorbike. The cycle stands in one of three places, chosen anew each time. Start it from Play, or from the yellow MISSION circle on the road east of the hostels. People, beats and the story are made up.
- **Jobs:** a cycle race with Ujjwal, a photo walk with the phone camera, and a parcel run from the Main Gate to four hostels.
- **Cycle stands:** 24 blue stands. Walk up to any cycle and press F. Get off beside an empty rack to leave one there.
- **Points:** for chapters, games, jobs and each new place found.

Who is about depends on the real hour. Courts fill up from about 4 pm and empty by 9 pm under floodlights, walkers thin out after 8 pm, and delivery riders on scooters are busiest from about 8 pm to 1 am. Up to eight cars and autos drive inside the campus by day and about one late at night; they brake for you and go round you if you stand in the way. The hours are in `HOURS` (`src/play/matches.js`), `busy` (`src/actors/life.js`), `RIDERS` (`src/play/delivery.js`) and `COUNT` (`src/actors/campuscars.js`).

## Change the story

`src/play/story.js` is plain text: every line people say in the three stories, every task, what the friends say when you meet them, and what a friend says from the back seat (`REMARKS` about places, `RIDING` about how you ride). `npm test` tells you if a name or a place in it is misspelt. Looks and colours of the six friends are in `WHO` at the top of `src/play/cast.js`. The rules of the games, and how hard they are, are in `src/play/games.js` and `src/play/games2.js`.

## What is live

- **Nobody can choose the time or the weather.** Morning, evening and night come when they come in Jaipur. The sun rises in the east and sets in the west along its real path for the date, and so does the moon, with its real phase.
- **Time, sun, moon:** worked out from the date and the campus position (`src/world/live.js`). Sunrise and sunset agreed with Open-Meteo to the minute on the day this was built.
- **Weather:** Open-Meteo, read every 10 minutes: cloud, rain, wind, visibility, temperature, fine dust. If it cannot be reached, the page says so and uses a typical day for the month.
- **Wind and rain are physical:** wind pushes on you and bends the trees, wet roads have less grip.

## Picture quality

Menu, Picture quality. Auto picks High for a strong graphics card, Medium for other computers and good phones, and Phone for the rest. The menu also has switches for the effects, and four colour moods: Natural, Gulabi, Film and Bright.

| Effect | What you see | Where it is |
|---|---|---|
| Bevel | Edges of walls, kerbs, steps and piers catch a line of light | `bevel` in `src/world/surface.js` |
| Normal and roughness maps | Bumps, and dull or shiny patches, on roads, paving, stone, plaster and roofs | `surface` in `src/world/surface.js`, painted by `tools/make_surface.py` |
| Ambient occlusion | Shade in corners, joints and under cars | `mAO` in `src/world/post.js` |
| Soft shadows | Sharp at the foot of a thing, softer further away | `patchShaders` in `src/world/surface.js` |
| HDRI and reflections | A 360 degree picture of the campus around you, mirrored in cars, windows and water | `Probe` in `src/world/surface.js` |
| Reflections in wet roads | Buildings and people mirrored when it rains | `mSSR` in `src/world/post.js` |
| Volumetric light | Sun rays through trees, glow under lamps at night | `mAir` in `src/world/post.js` |
| Depth of field | Blurred background in talks, photos and on the start page | `mDof` in `src/world/post.js` |
| Motion blur | The sides blur above about 15 km/h; the rider stays sharp. Off if your device asks for reduced motion | `mMB` in `src/world/post.js` |
| Colour grading | The mood changes with the height of the sun | `MOOD` and `LOOK` in `src/world/post.js` |
| Particles | Dust, spray, leaves, specks in sunbeams, raindrops, insects at lamps | `src/world/particles.js` |

Phone quality has only the dust and the leaves, to stay fast. If the frame rate stays low, the ride gives up sharpness first, then the mirrored campus, then rays, blur and wet-road reflections, then shadows, then the whole finishing pass. The menu shows the current frame rate.

## Physics

`src/actors/physics.js` has no graphics in it, so it can be tested: `npm test` compares it with textbook answers (terminal speed, braking distance, coasting, slope, lean angle, jump height, bounce, momentum). Pickup and brakes are set stronger than on a real cycle because that is more fun to ride: 0 to 20 km/h takes under 2 seconds. The numbers are in `SPEC` at the top of the file.

Raised floors (stages, steps, platforms) are solid from the side: anything higher than 35 cm cannot be walked or ridden into, only stepped onto from a stair or ramp. This is `sides` in `src/actors/player.js`.

## Change the campus

Edit the data, then run the script. You need Python 3 with `shapely`, `numpy`, `scipy` and `pillow`.

| To change | Edit | Then run |
|---|---|---|
| Names, facts, lawns, courts, parking | `data/places.json`, `tools/make_corrections.py` | `npm run world` |
| Storeys and wall styles | `data/building_styles.json` | `npm run world` |
| Roads, missing buildings, woods, poles | `tools/make_corrections.py` | `python tools/make_corrections.py`, then `npm run world` |
| Hostel walls, gates, cabins, chairs, where dogs live | `compounds` and `dogs` in `tools/make_corrections.py` (more dogs are spread over the campus by `tools/build_world.py`); shapes in `src/world/compounds.js` | `python tools/make_corrections.py`, then `npm run world` |
| Wall and ground textures | `tools/make_textures.py` | `npm run textures` |
| Bumps and shine of those textures | `tools/make_surface.py` | `npm run textures` |
| Leaves | `tools/make_leaves.py` | `python tools/make_leaves.py` |
| The dogs' shape / movements | `tools/make_dog.py` / `src/actors/dogs.js` | `python tools/make_dog.py` (needs `scikit-image` and `bpy`) / nothing |
| Cycle stands, where the friends stand, where games and chapters start | `stands` and `spots` in `tools/make_corrections.py` | `python tools/make_corrections.py`, then `npm run world` |
| Shape and paint of the cars, autos and buses | `src/actors/vehicles.js` | nothing |
| How many cars drive inside the campus, and where they stop | `COUNT` and the stops in `src/actors/campuscars.js` | nothing |
| Floodlights | `POLES` and `MAP` in `src/play/floods.js` | nothing |
| Campus boundary | `CAMPUS` near the top of `tools/build_world.py`; it is cut back to the edge of every public road, and a road that meets it gets a shut gate | `npm run world` |
| Which way a building faces, for its paved front, door and board | `front` in `tools/make_corrections.py`; names on the boards in `src/world/signs.js` | `python tools/make_corrections.py`, then `npm run world` |
| Spice Square and its garden | `src/world/spice.js` | nothing |
| Cricket steps and pavilion | `src/world/grounds.js` | nothing |
| VLTC entrance hall, courtyard and the way through | `src/world/vltc.js`; the rooms are cut out of the building's outline by `carve` in `tools/make_corrections.py` | `python tools/make_corrections.py`, then `npm run world` if you change `carve` |
| Prabha Bhawan: front, porch, inner court, side steps, fountain, parking sheds | `src/world/prabha.js`; its outline is `PRABHA` in `tools/make_corrections.py` | `python tools/make_corrections.py`, then `npm run world` if you change the outline |
| Open Air Theatre | `src/world/oat.js` | nothing |
| The yellow circles that open the games | `RINGS` in `src/play/play.js` | nothing |
| The mission at Hostels 6 and 9: who stands or walks where, how far they see, how fast they run, where the cycles are | `CREW`, `RACKS` and `reach` in `src/play/heist.js`; the talks are `JOBS.heist` in `src/play/story.js` | nothing |
| How long you can sprint and how fast energy comes back | `STAMINA` in `src/actors/player.js` | nothing |
| Piya Milan Chowk, the shopping centre, its fountain and tables | `src/world/shops.js` | nothing |
| Gate, Pratap Sthal, Chandrashekhar towers, court nets | `src/world/landmarks.js` | nothing |

The people come from `tools/make_people.py`, which needs Blender's `bpy` package and the Rocketbox files; you only need it to change characters.

OpenStreetMap was traced from older pictures and sits about 4 to 9 m off the 2026 satellite view. `data/alignment.json` holds the measured shift of every road and building, and `build_world.py` applies it first. After any change run `npm run check`: it reports any building, tree, parked cycle, pot, lamp or guard that touches a road.

`make_corrections.py` rewrites parts of `places.json`, so change those parts in the script.

## Please check these on campus

- **Hostel 9.** MNIT's warden lists give H-9 to Aurobindo. Google Maps marks the crescent block beside Hostel 6 as "HOSTEL-9". The ride shows both: Aurobindo as H-9, and the crescent as "Hostel 9", sharing one boundary and gate with Hostel 6.
- Hostel walls and gates. Where each one comes from:
  - Visitor pictures of 2022: Hostels 4 and 5.
  - Street View of May 2014: Hostels 6, 8, Aurobindo, Gargi and Vinodini.
  - 2026 satellite picture, so the place is right but the style is a guess: Hostels 1, 7, Aravali and Chandrashekhar. The east wall of Chandrashekhar is outside the picture and is a guess.
  - Guesses: the gates of Hostels 2 and 3, Maitri and Acharya Bhawan, and the fence along the road at Hostels 2 and 3 (Street View of 2014 shows only a wire fence there).
- Piya Milan Chowk. The shopping centre follows photographs from 2020 to 2022 and the 2026 satellite picture. The mast on the roundabout is drawn from its shadow, so its height and top are guesses. Which shops are open today is not known.
- Campus boundary. The west wall along JLN Marg is mapped. The rest was read from the 2026 satellite picture: it runs along the edge of Sansthan Path, Calgiri Marg and the houses in the south. The wall's look is a guess, and so are the shut gates at the old entrance and on the Agra Road side.
- VLTC. The entrance hall follows visitor photos of 2018 and 2022, a 360° picture of 2019 and MNIT's film of October 2020; the courtyard and the red path follow the 2026 satellite picture. Three things are simplified: the courtyard is at the same level as the hall (on campus it looks one floor lower), two glass doors in the back wall lead straight out to it, and the passage to the south side is straight and flat. Heights and the inside of the passage are estimates.
- Prabha Bhawan. The front, porch, side steps, fountain and inner court follow visitor photos from 2016 to 2023, and the outline, court and solar parking sheds follow the 2026 satellite picture. The size was worked out from one photo and the satellite picture, so heights may be about a metre off. The south corner is a mirror image of the north one, the back and side walls are a repeated pattern, the boards in the passage are empty, and the small porch on the north side is a guess. Only the porch, the passage and the inner court can be entered.
- Open Air Theatre. The stage, the back wall with three openings and the steel roof follow visitor photos of 2022. The red steps and the small round stage behind the wall are from a photo of January 2020, before the roof was built, so they may look different now.
- Staff gate. The satellite picture shows two white posts in the driveway. The gate stands back from Sansthan Path so that nothing touches the road; its look is a guess.
- Football ground. The green wire fence on a low stone base is from a visitor photo of January 2026. The photo shows one side only; the ride has the same fence all round. The gate's place is a guess.
- Cricket ground. The walls, stone steps and pavilion follow the 2026 satellite picture and MNIT's athletic meet photos of October 2026. Light masts: six at tennis and four at cricket can be seen by their shadows; the other two at cricket and all four at football are estimated spots. The gate at the end of the tennis road is seen from above; the one on the north field is a guess.
- Department buildings. Stone, white bands and piers follow Street View of 2014 and newer visitor photos of Computer Science and Electronics. Electrical, Physics and Chemical are drawn with three storeys and Civil and Chemistry with two, which is an estimate. Doors, porches and red name boards are placed by eye.
- Paving. Every building has a concrete strip and a paved front with a path to the road. Large paved courts (Electronics, the canteen, Prabha Bhawan, Spice Square) follow the satellite picture; the rest is a rule.
- Cycle stands, playing hours, floodlights at the smaller courts, delivery riders, and the cars inside the campus with their routes and hours. All invented. The cars are original designs, not any company's model. The riders carry made-up colours and no company's name, because those names and logos are trademarks.
- How many dogs there are and where they rest. Those are invented.
- Which blocks are Parijat (H-1), Chaitanya (H-2) and Satpura (H-3).
- The number of storeys. Most are estimates.
- Physics, Mathematics, Chemistry and Humanities block labels.
- The guards' uniform. It is a generic one.
- Maitri (H-11), and PG Hostel (H-10), which is not placed.
- Road widths. They are 5.2 m for main roads, 4.2 m for others and 3.4 m for lanes, judged by eye.
- The new main gate, which was modelled from a satellite picture and press photographs.

## Licences

Map data © OpenStreetMap contributors and Overture Maps Foundation (Google Open Buildings, Microsoft), ODbL 1.0. Weather by Open-Meteo, CC BY 4.0. Characters and motion: Microsoft Rocketbox, MIT. three.js, MIT. Khand and Hind fonts, SIL OFL 1.1. Keep the in-app credits if you publish it.
