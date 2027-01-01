"""Things read by eye from public satellite pictures and Street View on 30 December 2026 and written down as plain coordinates.
Positions are approximate, usually within a few metres. Edit here, then run build_world.py."""
import json, math, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def tile(cx, cz, s): return lambda *p: [[round(cx + (x - 640) * s, 1), round(cz + (y - 400) * s, 1)] for x, y in p]
G = tile(-576.0, -232.2, .2153); PS = tile(-218.5, 77.4, .2153); SP = tile(129.1, 176.9, .19); MI = tile(-446.9, 254.3, .418); AR = tile(595.9, 276.4, .418); NT = tile(-218.5, -364.9, .418); ST = tile(-19.9, 143.7, .418); SW = tile(-479.7, 143.7, .418); VB = tile(39.7, 79.6, .2487); CH = tile(665.4, 44.2, .2487); WT = tile(-479.7, -121.6, .418); CT = tile(-19.9, -121.6, .418)
def along(x0, z0, deg):  # a frame that runs along a building: a to the right, b away from its front
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); return lambda *p: [[round(x0 + a * c - b * s, 2), round(z0 + a * s + b * c, 2)] for a, b in p]
VT = along(60.75, -109.25, 12.8); OT = along(-190.2, 65.2, -41.9); PT = along(-314.4, -151.5, 102.8)   # the lecture theatre complex, the open air theatre and Prabha Bhawan, as modelled in src/world/vltc.js, oat.js and prabha.js
# The lecture theatre complex: an open hall at the front, a courtyard behind it and a way through to the south side. Traced from the 2026 satellite picture, drawn a little shallower so it fits the mapped outline.
YARD = [(-15.5, 29.5), (-25, 30), (-25.8, 38.9), (-28.6, 43.6), (-33.4, 46), (-38.6, 45.5), (-43.5, 42.6), (-47, 39.3), (-48.5, 46), (-48, 60), (-47, 71), (-29.5, 71), (-27.5, 63), (27.5, 63), (29.5, 71), (50, 71), (50.6, 58.8), (49, 46.8), (46, 42.4), (41.6, 45.9), (36.1, 45.9), (31.8, 43.6), (28.6, 38.9), (27.6, 30), (15.5, 29.5)]
_in = [(4.4, 60.2), (4.4, 52.8), (7.2, 51.4), (7.2, 46.6), (4.4, 45.2), (4.4, 35.7), (5.5, 34.4)]   # where the lawns meet the red path
LAWNS = [[(-a, b) for a, b in _in] + [(-21.5, 34.4), (-23, 40.6), (-26.6, 46.6), (-32.6, 49.6), (-39.4, 49.2), (-44.4, 47), (-44.6, 61), (-26.4, 60.2)], _in + [(24, 34.4), (25.6, 40.6), (29.4, 46.6), (35.2, 49.6), (42, 49.6), (45.6, 47.4), (46.4, 61), (26.4, 60.2)]]
# Prabha Bhawan: outline from the 2026 satellite picture, storeys and the recessed entrance from visitor photos of 2017 to 2023
PRABHA = [(-41.5, -1.2), (-26, -1.2), (-26, 1.6), (-18.6, 1.6), (-18.6, 0), (-16.3, 0), (-16.3, .9), (-8.2, .9), (-8.2, .1), (-6, .1), (-6, 4), (6, 4), (6, .1), (8.2, .1), (8.2, .9), (16.3, .9), (16.3, 0), (18.6, 0), (18.6, 1.6), (26, 1.6), (26, -1.2), (38.4, -1.2), (38.4, 34), (41, 34), (41, 55.6), (35, 58.4), (4.4, 58.4), (3.4, 66.4), (2, 68.8), (0, 69.6), (-2, 68.9), (-3.5, 66.6), (-3.9, 58.5), (-36.9, 58.6), (-36.9, 14.5), (-41.5, 14.5)]
PCOURT = [(-12.5, 15), (10, 15), (10, 33.3), (-12.5, 33.3)]
aravali = {k: dict(s='aravali', f=7, r=2) for k in ('8e73', '5466', '3f38', '060e', '9188', '4e98', 'd7e7')}
def smooth(p, n=2):  # rounds the corners of a drawn road, keeping its two ends
    for _ in range(n):
        q = [p[0]]
        for a, b in zip(p, p[1:]): q += [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]
        p = q + [p[-1]]
    return [[round(v, 1) for v in c] for c in p]
F = dict(
 drop_roads=['w1545021958', 'w1492201003', 'w865638280'],                     # the old gate road, now closed off by the new gate
 insert=[dict(i='w375071678', at=1, p=[-635.4, -254]), dict(i='w375110749', at=14, p=[-515.4, -227.9])],
 roads=[dict(i='archlane', k='service', w=4, q=1, g=SW((1226, 184), (1204, 160), (1172, 143), (1122, 132))),
        dict(i='gateN', k='service', w=5.6, n='MNIT main road', o=1, g=smooth([[-635.4, -254], [-618, -252.3], [-600, -248.9], [-567.5, -242.7], [-548, -241.8], [-533, -247.5], [-520, -258.5], [-506.6, -260.1]])),
        dict(i='tennisroad', k='service', w=5.4, q=2, g=smooth([[158.6, 274.4], [150, 270.6], [140, 266.6], [115.4, 259.6], [95, 255.4], [85, 253.2], [81.6, 249.6], [81.4, 245.2]], 1)),   # ends in the small yard beside the tennis courts; the 2026 pictures show no road across the grounds
        dict(i='gateS', k='service', w=5.6, n='MNIT main road', o=1, g=smooth([[-515.4, -227.9], [-530, -226.5], [-548, -227.4], [-570.7, -226], [-602, -231.9], [-622, -233.6], [-640.3, -229.6]]))],
 painted_rings=['w1492201012'], mini_circles=[[-210.5, 44], [160.5, 141.8]], piya=[-155.3, -183.4],
 drop_overture_roads=["d7085f11", "eec6a52b"], keep_overture_roads=['f71e7775', 'b6ca69d7'], keep_as_road=['b6ca69d7'],
 demolished=[[[-41, 207], [0, 217], [-3, 234], [-46, 226]], SW((975, 186), (1070, 200), (1072, 245), (1145, 255), (1125, 370), (975, 350)), [[-462, -72], [-434, -72], [-434, -36], [-462, -36]], [[205, 270], [262, 270], [262, 286], [205, 286]], [[613, 25], [623, 25], [623, 38], [613, 38]], [[-101, -232], [-71, -232], [-71, -193], [-101, -193]], SP((500, 244), (786, 244), (786, 566), (430, 500), (440, 250)), G((395, 130), (800, 130), (930, 230), (930, 420), (700, 600), (380, 640), (360, 330)), [[-255, 60], [-150, 60], [-150, 112], [-196, 112], [-196, 100], [-232, 100]]],
 no_building=[[-282.0, -202.6, 7], [-217, 105, 6], [-300, -157, 16], [645, 72, 20], [100, 254, 14], [78, 247, 8], [610, 31, 5]],
 overture={**aravali, '0006': dict(s='aravali', f=2, r=1), 'eeb2': dict(s='miic', f=3, r=2), '0fad': dict(s='hall', f=1, fh=9, r=3), 'e87d': dict(s='canopy', r=1), 'eada': dict(s='canopy', r=2), 'f771': dict(s='canopy', r=4), '0356': dict(s='canopy', r=1), '15f9': dict(s='canopy', r=4),
   '775f': dict(s='canopy', r=4), '5476': dict(s='dept', f=1), 'd6b1': dict(s='canopy', r=2), 'f9b9': dict(s='skip'), 'cf5b': dict(s='canopy', r=2), 'ca3b': dict(s='canopy', r=2), 'ff07': dict(s='canopy', r=2), '7f6a': dict(s='canopy', r=4), '4835': dict(s='skip'), '7fe0': dict(s='skip'), 'def8': dict(s='quarters', f=1), 'a637': dict(s='workshop', f=1, fh=5, r=1), 'a490': dict(s='workshop', f=1, fh=5, r=1), '6542': dict(s='workshop', f=1, fh=4.5, r=1), '3a61': dict(s='workshop', f=1, fh=6, r=4), '7667': dict(s='quarters', f=2)},
 # roads redrawn by hand, small pushes, and road ends to join on to the nearest road
 redraw={'w734645206': [[46.0, -136.3], [44.3, -128.9], [45.7, -123.4], [47.7, -121.4], [50.2, -119.6], [54.4, -117.9], [59.4, -116.4], [69.2, -114.2], [78.9, -111.9], [82.6, -112.0], [86.2, -113.9], [89.3, -117.5], [92.3, -121.7], [95.3, -125.8]],   # the drive under the VLTC portico, kept between its two rows of columns
  'w375110767': [[162, 277.2], [208.8, 277.8], [253.4, 278], [290, 277.4], [311, 277]], 'w931660248': [[208.8, 277.8], [208.9, 300], [209.4, 318], [213, 326], [221, 327.4], [240, 327.2], [249.5, 326], [253.4, 318], [253.4, 300], [253.4, 278]]},
 nudge=[[-153.5, -187.2, -0.5, -3.4, 5], [-522, -188, 5.5, 0, 48], [598, 185, 3, 0, 55]],
 detour=[dict(near=[-155.3, -180.7], pts=[[-159.8, -174.5], [-162.6, -181], [-160.6, -187.6]])],
 joins=[['tennisroad', 0], ['archlane', 0], ['w375110767', 0]],
 # outlines in the open data with no roof under them in the 2026 pictures
 phantom=["048eb99", "082c46d", "0939a19", "0bd1b45", "0c8fda2", "110fde6", "13d46dc", "141015f", "19c1f78", "1a1c94e", "1a1e1a3", "229e3b0", "306f519", "31b46b7", "325598c", "33cf656", "38442ba", "4355e77", "4403897", "45db8e8", "485d35a", "49d8239", "4a01d79", "4b451de", "4b6a541", "4bc5881", "4d0d574", "545530a", "54e8c62", "571ec74", "5bfbac2", "5d53781", "5d842c9", "5ec3f9c", "5ee08c7", "60e01dc", "651e2b0", "69588fb", "6dfe110", "748b104", "7e52579", "80cbbd5", "80dbd4f", "84b4f38", "84d8651", "8547037", "8594226", "8ac53b4", "93db761", "9d31d62", "ad5d84f", "ae182d3", "af7bb52", "b561293", "b9b2f2c", "ba8b4da", "c93fe71", "cf0851e", "d10e0e9", "d1e371e", "d3b81fc", "d986f40", "db4f86b", "dc200ed", "dd8ca06", "e0c4121", "e7d637e", "ee84b8b", "f260ffb", "f419e52", "f695b77", "fbd3fbb", "fc83394"],
 # outlines with rooms you can walk into: the open parts are taken out, and some of what is left is lower than the rest
 carve={'w1066413482': dict(ring=PT(*PRABHA), open=[PT(*PCOURT), PT((-2.6, 3), (2.6, 3), (2.6, 16), (-2.6, 16))], low=[]),
  'w1421920109': dict(open=[VT((-15.5, -4), (15.5, -4), (15.5, 30), (-15.5, 30)), VT(*YARD), VT((-4.5, 60), (4.5, 60), (4.5, 96), (-4.5, 96))], low=[dict(f=3, g=VT((-39.5, -6), (-14, -6), (-14, 30.2), (-39.5, 30.2))), dict(f=3, g=VT((14, -6), (42, -6), (42, 30.2), (14, 30.2)))])},
 cut=[dict(x=-565.2, z=236.7, w=16, d=17, r=13), dict(x=-535.5, z=241.8, w=23, d=12, r=13), dict(x=492.5, z=250.5, w=34, d=15, r=1),
      dict(x=737.6, z=10.8, w=34.8, d=28.6, r=-2), dict(x=-339, z=-163, w=16, d=29, r=13)],
 add=[dict(i='x-aravali-c', s='aravali', f=7, r=0, g=AR((632, 322), (651, 314), (668, 346), (690, 382), (716, 410), (748, 430), (772, 436), (768, 458), (738, 450), (706, 432), (678, 402), (654, 368))),
      # Chandrashekhar Hostel (H-16), traced from the 2026 picture; storeys counted on a visitor photo of September 2025
      dict(i='x-chandra', s='chandra', f=5, r=0, g=CH((843, 165), (1013, 157), (1021, 366), (852, 373))), dict(i='x-chandra', s='chandra', f=5, r=0, g=CH((1015, 246), (1165, 232), (1165, 282), (1019, 289))),
      dict(i='x-chandra', s='chandraw', f=1, fh=4.2, r=0, g=CH((819, 168), (842, 167), (843, 240), (821, 241))), dict(i='x-chandra', s='chandraw', f=1, fh=4.2, r=0, g=CH((823, 304), (848, 302), (851, 372), (826, 374))),
      dict(i='x-chandra-m', s='chandraw', f=2, fh=4, r=0, g=CH((1030, 48), (1123, 45), (1126, 183), (1037, 187))), dict(i='x-chandra-m', s='canopy', f=1, r=4, g=CH((1031, 9), (1124, 7), (1124, 42), (1031, 45))), dict(i='x-chandra-p', s='shed', f=1, r=0, g=CH((958, 32), (1000, 32), (1000, 100), (960, 102))),
      dict(i='x-h5shed', s='canopy', f=1, r=2, g=[[369.4, 218], [373, 218], [373, 231.5], [369.4, 231.5]]), dict(i='x-parkshed', s='canopy', f=1, r=2, g=VB((700, 140), (723, 146), (706, 252), (677, 246))),
      dict(i='x-soft', s='workshop', f=1, fh=6, r=4, g=SW((1005, 188), (1067, 202), (1052, 268), (990, 254))), dict(i='x-foundry', s='works', f=1, fh=6, r=0, g=SW((990, 260), (1078, 280), (1060, 360), (985, 344))), dict(i='x-spectro', s='workshop', f=1, fh=7, r=4, g=SW((1087, 244), (1142, 258), (1121, 362), (1068, 350))),
      # MNIT Shopping Centre: three small blocks in a shallow curve, modelled by hand in src/world/shops.js
      dict(i='x-shops', s='hand', f=1, fh=4.15, g=[[-85.8, -227], [-80, -230.1], [-78.9, -227.7], [-75.6, -229.1], [-73.6, -224.3], [-82.5, -220.2]]), dict(i='x-shops', s='hand', f=1, fh=4.15, g=[[-82.5, -217.8], [-72.9, -215.9], [-75.1, -205.9], [-84.8, -207.4]]),
      dict(i='x-shops', s='hand', f=1, fh=4.15, g=[[-85.4, -204.3], [-81.9, -199.8], [-87.8, -195.7], [-92.1, -200.3]])],
 blue_roofs=[[[-420, 160], [-286, 150], [-286, 340], [-420, 330]]],
 acharya=[[400, -370], [610, -370], [610, -262], [400, -262]],
 # wooded ground, by eye
 woods=[[[-690, 230], [-660, 110], [-625, -60], [-622, -190], [-535, -190], [-508, -120], [-536, 20], [-566, 62], [-562, 190], [-596, 205], [-606, 262]],
        [[-505, -240], [-396, -214], [-404, -112], [-486, -116], [-512, -170]], NT((560, 500), (680, 540), (850, 700), (870, 740), (820, 790), (560, 760), (500, 660)),
        [[300, -92], [470, 8], [530, 50], [505, 92], [410, 92], [402, 20], [330, -28], [288, -60]], AR((60, 0), (400, 0), (395, 225), (250, 235), (60, 125)), [[286, -52], [470, 45], [560, 60], [600, 95], [520, 100], [470, 200], [405, 176], [395, 90], [405, 12]],
        AR((900, 290), (1150, 300), (1150, 590), (950, 600), (880, 440)), AR((60, 370), (250, 360), (250, 600), (60, 620)), [[-150, 190], [-240, 180], [-250, 110], [-228, 108], [-205, 160]], [[-268, 262], [-160, 215], [-120, 380], [-300, 380]], [[95, -10], [155, 0], [155, 130], [100, 112]], [[-200, -20], [-40, 20], [-56, 60], [-196, 30]],
        [[-398, 330], [-420, 300], [-300, 290], [-300, 380], [-360, 390]], [[170, 130], [262, 128], [262, 60], [170, 60]], [[600, 80], [700, 75], [745, 120], [700, 180], [600, 190]]],
 # one mapped outline that is really several buildings: outline part, new style, storeys
 split={'w361514407': [([[-290, -62], [-230.1, -48], [-230.1, -45.9], [-234.7, -27.2], [-234.9, -25], [-290, -30]], 'ece', 3), (None, 'coe', 1)],
        'w361514409': [([[-420, 20], [-361.5, 30], [-361.5, 38.9], [-363.7, 47.9], [-365.5, 58], [-420, 58]], 'block', 3), (None, 'wing', 1)]},
 # which way a building faces, where photos show it (x, z)
 front={'w361514376': [.23, -.97], 'w361514407': [.23, -.97], 'w361514412': [.23, -.97], 'w361514375': [-.23, .97]},
 poles=[[[178, 134], [262, 131], [330, 139], [372, 157], [420, 190], [440, 215], [560, 216], [700, 217]], [[164.8, 130], [164.8, 60], [166.5, -40], [167, -84]], [[152.5, 160], [152, 250], [146, 350]], [[-497, -270], [-420, -250], [-330, -229], [-250, -208], [-172, -190]], [[-296, 118], [-290, 215], [-312, 330]], [[-250, 118], [-262, 190], [-300, 330]]],
 stone_walls=[],
)
json.dump(F, open(f'{R}/data/corrections.json', 'w'), indent=0)

P = json.load(open(f'{R}/data/places.json'))
D = {p['id']: p for p in P['places']}
def put(i, **k):
    if i in D: D[i].update(k)
    else: D[i] = dict(id=i, **k); P['places'].append(D[i])
put('h9b', n='Hostel 9 (beside Hostel 6)', l='Hostel 9', k='hostel', b=['w361528732'], f='Google Maps and students call this block Hostel 9. It shares one boundary and one iron gate with Hostel 6. The institute gives the number H-9 to Aurobindo.', s='google', c=2)
put('main-gate', x=-569, z=-234.4, r=34, f='The new entrance, opened in December 2026: fort-style towers and arches with a steel canopy. The old gate road beside it is closed.', s='press', c=3)
put('pratap', n='Pratap Sthal', l='Pratap Sthal', k='landmark', x=-215.1, z=82.2, r=26, f='A retired Indian Air Force Mi-8 helicopter named Pratap stands on a round stone plinth, ringed by benches and hedges.', s='google', c=3)
put('oat', x=-172, z=85.6, r=26, f='A raised stage under a steel roof, facing a lawn with curved paths. Three openings in its back wall lead to red steps and a small round stage behind.', c=3)
put('vltc', at=[50, -74], r=46, f='48 classrooms for 6,792 students at a time. Inaugurated on 13 October 2020. Walk in through the open entrance hall, out to the courtyard and through to the south side.')
put('spice', x=123, z=165, r=26, f='The food court opened on 15 August 2026: stalls with round windows, a dark stone court with a pool, and a garden with round tables at the back.', s='site', c=3); D['spice'].pop('b', None)
for old, new, n, l in (('h1-2a', 'h1', 'Parijat Hostel (H-1)', 'Parijat'), ('h1-2b', 'h2', 'Chaitanya Hostel (H-2)', 'Chaitanya'), ('h1-2c', 'h3', 'Satpura Hostel (H-3)', 'Satpura')):
    if old in D: q = D.pop(old); q.update(id=new, n=n, l=l, c=1, f='Matched to this block from the hostel numbers shown on public maps. Tell us if it is a different one.'); D[new] = q
put('tks', x=161, z=144); put('piya', n='Piya Milan Chowk', l='Piya Milan Chowk', x=-155.3, z=-183.4, f='The roundabout with a tall mast on a stepped round base. The shopping centre and its fountain are just up the road.');
put('shops', n='MNIT Shopping Centre', l='Shopping Centre', k='food', x=-97, z=-211, r=19, acc=[-107, -224], s='shops', c=3, f='A curved row of small shops facing a paved court with a blue-tiled fountain and round green tables: milk parlour, stationery, fruit and vegetables, printing.');
put('h4', acc=[381.6, 251], board=0); put('h7', acc=[435, 296.3]); put('uphaar', x=-164, z=-301.3); put('tank', x=-202.2, z=-245.7); put('agarden', x=652, z=16); put('miic', b=['veeb2'], c=2); put('h15', b=['v8e73', 'v5466', 'v3f38', 'v060e', 'v9188', 'v4e98', 'vd7e7', 'x-aravali-c'], c=3, f='A new boys\u2019 hostel, about 600 places: four wings fanning out from a curved front.')
put('h16', n='Chandrashekhar Hostel (H-16)', l='Chandrashekhar', k='hostel', b=['x-chandra'], s='google', c=3, f='The newest boys\u2019 hostel: five storeys round a courtyard, with a turned brown stair tower at the entrance.')
put('foundry', b=['x-foundry']); put('mrc', n='Materials Research Centre', l='Materials Research', k='academic', b=['x-spectro'], s='google', c=2, f='Shared instruments for looking at the structure of materials.'); put('netf', n='National Earthquake Testing Facility', l='Earthquake Testing', k='academic', b=['v0fad'], s='google', c=2, f='The tall red-roofed hall, where building frames are shaken to see how they behave in an earthquake.'); put('acharya', b=['acharya'], c=2, f='Tall staggered blocks on the northern edge of the campus.')
put('physics', b=['w361514409']); put('tennis', x=113, z=219); put('prabha', at=PT((0, 1))[0], acc=PT((0, -27))[0], r=44, f="The main administrative building, with an inner court behind the porch. MNIT's 2022 welcome guide places the Mini Auditorium and an ICICI Bank branch here.")
put('football', x=104, z=319, l='Football', acc=[93, 255], f='A full-size pitch inside a tall green wire fence, with floodlights.'); put('cricket', x=-37, z=287, acc=[82, 247], f='A walled ground with stone steps for the crowd, a small pavilion and floodlights.'); put('volleyball', x=20, z=66); put('basketball', x=75, z=82); put('kabaddi', n='Kabaddi Courts', l='Kabaddi', k='sport', x=201, z=257, r=24, board=0, s='google', c=3, f='Two courts on a concrete floor at the end of the sandy hostel ground.')
P['gates'][0].update(x=-569.1, z=-234.4, r=100.8, w=30)
next(g for g in P['gates'] if g['id'] == 'staff').update(back=6.5)   # stands back from Sansthan Path, its leaves opening inwards
def A(k, g): return dict(k=k, g=g)
keep = []
P['areas'] = [
 A('pitch', [[-101, 208], [-35, 222], [77, 244], [73, 268], [69, 284.4], [65.2, 303.6], [61, 322.8], [58.2, 340.6], [52.2, 366], [32, 364], [11, 355.6], [-27, 349.8], [-61, 344], [-96, 335.8], [-118, 326], [-120, 309], [-119.6, 284], [-113.6, 254], [-106.6, 212]]),
 A('pitch', [[-66, 95], [-50, 95.4], [-18, 101.4], [14.2, 104], [27, 113.5], [43.5, 125], [58, 138], [72.7, 149.6], [96, 153], [90, 192], [85, 201], [77, 238.8], [61, 234.6], [-35, 210], [-83, 200], [-81, 163], [-78, 151]]),
 A('pitch', [[76.8, 260], [146.4, 274.4], [147.6, 375], [62, 373], [53.4, 366], [59.4, 340.6], [62.2, 322.8], [66.4, 303.6], [70.2, 284.4], [74.4, 267.5]]),
 A('concrete', [[78.2, 240.6], [87, 238.8], [90, 248], [87.4, 252.6], [79, 250.6]]), A('paved', [[90, 248.4], [147, 261.6], [146.2, 264.6], [89.4, 251.6]]), A('paved', [[80, 256.8], [146, 271.8], [145.2, 274.2], [79.6, 259.6]]), A('paved', [[149.3, 277], [154.4, 277], [154.2, 374], [149, 374]]),
 A('concrete', [[-57, 83], [-7, 92.6], [-7.6, 97.4], [-19, 98.6], [-50, 92.6], [-57.6, 90]]), A('paved', [[-78.8, 151], [-81.4, 151], [-69.6, 102], [-67.2, 102.6]]),
 A('lawn', [[-467, 30], [-433, 37], [-447, 92], [-481, 86]]), A('lawn', [[-357, -335], [-283, -316], [-301, -252], [-365, -269]]), A('paved', [[-114, -211.5], [-107.5, -219.2], [-101.5, -222.8], [-94, -228.4], [-89.6, -232], [-85.6, -231], [-83, -221], [-83, -206], [-92, -199], [-98, -200.6], [-104.5, -201], [-109.5, -203.4]]), A('sand', [[-138.6, -191.8], [-126, -201.8], [-119.6, -194.4], [-113.6, -182.4], [-122.4, -183.2], [-132.6, -186.2]]),
 A('paved', [[377.6, 259.4], [381.4, 259.4], [381.3, 291], [377.7, 291]]), A('paved', [[49, -254.4], [53.2, -253.4], [50.8, -272], [46.8, -272]]),
 A('lawn', [[-72, -196], [18, -178], [14, -152], [-76, -171]]), A('lawn', NT((738, 358), (900, 395), (885, 455), (830, 440))),
 A('lawn', CH((470, 290), (540, 236), (600, 226), (655, 245), (688, 300), (690, 384), (600, 374), (500, 354), (455, 344))), A('paved', [[183.6, 245], [218, 246], [217.6, 268], [183.4, 267]]), A('paved', WT((474, 592), (545, 590), (552, 640), (522, 692), (468, 690))), A('grass', PT((-36, -49), (16, -49), (18, -96), (-34, -96))),
 A('lawn', [[-152, 65], [-110, 77], [-70, 91], [-42, 106], [-46, 150], [-62, 172], [-100, 180], [-150, 152], [-180, 114], [-165, 99]]),   # theatre lawn
 A('lawn', AR((680, 298), (760, 292), (800, 320), (818, 365), (790, 385), (755, 375), (735, 345), (725, 355), (752, 385), (745, 400), (720, 398), (690, 365), (672, 325))),
 # Spice Square, measured on the 2026 satellite picture and checked against the inauguration photos of August 2026
 A('slab', [[107, 147.6], [157.4, 147.6], [157.4, 184.4], [147.2, 184.4], [147.2, 159.3], [107, 159.3]]), A('tile', [[107.1, 159.3], [138.9, 159.3], [138.9, 175.4], [146.6, 175.4], [146.6, 184.6], [107.1, 184.6]]), A('lawn', [[144, 160], [146.6, 160], [146.6, 175.2], [144, 175.2]]),
 A('lawn', [[107.4, 184.8], [146.6, 184.8], [146.6, 203.4], [107.4, 194.2]]), A('lawn', [[147.4, 185.4], [152.6, 185.4], [152.2, 204.4], [147.4, 203.2]]), A('paved', [[92, 191.2], [152.8, 205.6], [152.8, 207.8], [91.6, 193.3]]), A('paved', [[152.9, 184.6], [157, 184.6], [156.6, 214], [152.9, 213]]),
 A('paved', [[-288.3, -78.3], [-206.8, -61.2], [-198.4, -55.4], [-199.4, -34.2], [-226, -40.6], [-231, -45.4], [-279, -57.4], [-290, -66.4]]), A('paved', [[-356, -78], [-349, -61.6], [-347.1, -61], [-345, -66], [-339.8, -68], [-334.6, -66], [-332.5, -60.2], [-326, -60], [-317, -70], [-312.6, -95.4], [-321.6, -97.6], [-326, -75]]), A('paved', [[-361, -123], [-310, -110], [-311.4, -102.6], [-325, -105.8], [-353, -110.4], [-362, -116.6]]), A('paved', [[-347, -58.6], [-318, -52.4], [-320, -45.4], [-342, -49.8]]), A('paved', [[-215, 49.8], [-206, 48.6], [-191.6, 51], [-191.4, 58.6], [-214, 59]]),
 A('slate', VB((702, 320), (890, 358), (868, 495), (672, 465))), A('sand', VB((478, 250), (685, 292), (640, 445), (447, 400))), A('court', SP((437, 492), (713, 558), (680, 747), (398, 690))), A('concrete', CH((492, 421), (663, 437), (648, 585), (477, 567))),
 A('concrete', CH((702, 228), (728, 206), (758, 226), (800, 285), (818, 300), (781, 316), (778, 346), (838, 424), (800, 430), (752, 385), (722, 380), (724, 300))), A('lawn', CH((745, 210), (806, 180), (818, 244), (797, 262), (780, 252))), A('lawn', CH((783, 322), (816, 306), (824, 376), (850, 380), (920, 392), (910, 418), (850, 416), (800, 376), (782, 344))),
 A('apron', G((372, 330), (420, 160), (455, 147), (490, 150), (560, 158), (612, 240), (650, 285), (735, 300), (770, 245), (925, 262), (930, 330), (912, 405), (880, 408), (752, 494), (690, 478), (570, 495), (480, 565), (370, 545), (385, 430))),
 A('paved', G((482, 0), (800, 15), (785, 190), (680, 205), (610, 205), (560, 155), (480, 130))),
 A('plaza', PS((605, 325), (700, 325), (760, 385), (760, 470), (735, 505), (660, 520), (580, 470), (560, 450), (560, 385))), A('plaza', PS((745, 335), (770, 330), (765, 470), (748, 470))),
 A('paved', [[355.8, 206.8], [366.5, 206.8], [366.5, 211.2], [355.8, 211.2]]), A('paved', [[541.6, 222.6], [547.4, 222.6], [547.4, 236.5], [541.6, 236.5]]), A('paved', MI((275, 300), (320, 280), (420, 285), (495, 300), (480, 430), (470, 480), (290, 395))), A('paved', AR((830, 280), (888, 280), (886, 390), (835, 370))),
]
_lawn = lambda k, e: PT(*[(k * a, b) for a, b in [(5.6, -24.6), (5.6, -14.4), (3.6, -12.8), (2.5, -10.8), (2.1, -8.4), (2.1, -2.2), (6.2, -2.2), (6.2, -.4), (15.2, -.4), (15.2, -6.4), (26.3, -6.4), (26.3, -1.6)] + e])
_lawnN = _lawn(-1, [(42, -1.6), (42, 12), (51, 12), (52.5, -14.6), (40, -19.4)]); _lawnS = _lawn(1, [(37.6, -1.6), (37.6, -18.6)])
P['areas'] += [A('lawn', _lawnN), A('lawn', _lawnS), A('paved', PT(*PCOURT)), A('paved', PT((-2.6, 3), (2.6, 3), (2.6, 16), (-2.6, 16))), A('paved', PT((-6, -2.2), (6, -2.2), (6, 4), (-6, 4))), A('paved', PT((-5.5, -24.8), (-5.5, -14.3), (-1.9, -8.4), (-1.9, -2), (1.9, -2), (1.9, -8.4), (5.5, -14.3), (5.5, -24.8))), A('paved', PT((-63, -24.6), (46, -24.6), (46, -34), (-63, -34))), A('lawn', PT((-50, -30.2), (-3, -30.2), (-3, -31.6), (-50, -31.6))), A('lawn', PT((3, -30.2), (42, -30.2), (42, -31.6), (3, -31.6))), A('plaza', PT((39.4, -17), (48.6, -16.6), (49.6, 27), (44, 46), (41.6, 46), (41.6, 33), (39.4, 33))), A('paved', PT((-41, 14.6), (-37, 14.6), (-37, 21.6), (-56, 21.4), (-56, 15), (-42, 15))), A('paved', PT((-52.4, -24.4), (-62.8, -24.4), (-62.8, -14.6), (-52.4, -14.6)))]
_hall = VT((-15.5, -4.1), (15.5, -4.1), (15.5, 30), (-15.5, 30))
_L = [VT(*q) for q in LAWNS]
P['areas'] += [dict(A('paved', VT((0, 29.5), *YARD[:13], (0, 63))), minus=_L[0]), dict(A('paved', VT((0, 63), *YARD[13:], (0, 29.5))), minus=_L[1]), A('paved', [[-191.7, 51], [-184.6, 53.4], [-182, 57.8], [-199.9, 67.8], [-206, 58.8]]), A('paved', VT((-4.5, 62), (4.5, 62), (4.5, 88), (6, 101), (-6, 101), (-4.5, 88))), A('concrete', _hall)] + [A('lawn', q) for q in _L] + [A('paved', OT((-9, -4.5), (9, -4.5), (13, 6), (15.6, 13.6), (-15.6, 13.6), (-13, 6)))]
P['courts'] = [dict(t='football', x=104.1, z=319.6, r=10.3, w=60, d=88), dict(t='cricket', x=-37, z=287.5, r=13, w=3.2, d=20.5), dict(t='basket', x=61.6, z=79.4, r=10.8, w=14.4, d=28, c='#b5483c'), dict(t='basket', x=88.4, z=85.6, r=10.8, w=14.4, d=28, c='#b5483c'), dict(t='volley', x=9.9, z=62.7, r=12, w=9, d=18), dict(t='volley', x=32.7, z=67.7, r=12, w=9, d=18),
 dict(t='tennis', x=95.3, z=214.9, r=11, w=10.97, d=23.77, c='#4c5c70'), dict(t='tennis', x=112.6, z=219.1, r=11, w=10.97, d=23.77, c='#4c5c70'), dict(t='tennis', x=130.4, z=222.9, r=11, w=10.97, d=23.77, c='#4c5c70'), dict(t='basket', x=638.3, z=68.9, r=6.5, w=15, d=28, c='#9a9b96'), dict(t='basket', x=657.6, z=71, r=6.5, w=15, d=28, c='#9a9b96'), dict(t='kabaddi', x=192.6, z=256.3, r=2, w=13, d=10), dict(t='kabaddi', x=208.9, z=256.9, r=2, w=13, d=10), dict(t='nets', x=77, z=165, r=12, w=3.6, d=19), dict(t='nets', x=84.5, z=166.6, r=12, w=3.6, d=19)]
# High net fences: outline, height, and the side (counted from 0) that has the way in
P['nets'] = [dict(g=VB((474, 246), (690, 288), (645, 450), (442, 404)), h=6, way=2), dict(g=VB((699, 316), (894, 355), (871, 499), (668, 468)), h=5, way=0), dict(g=ST((904, 520), (1040, 552), (1019, 642), (880, 606)), h=4, way=2),
 dict(g=CH((489, 417), (668, 433), (653, 589), (472, 570)), h=5, way=0)]
# Hostel boundaries. k: stone (rubble), panel (precast concrete), barb (rubble with barbed-wire brackets), grill (low wall with iron bars).
# Gates sit across a lane (width taken from the lane) or, with on=0, across an opening w metres wide. out: compass-style vector pointing out of the compound.
# side: which side of the gate, seen from outside, has the small gate and the guard's cabin. src: sv14 = Street View May 2014, v22 = visitor 360 picture 2022, sat = seen from above, est = estimated.
P['compounds'] = [
 # The football ground: green posts and green wire mesh on a low stone base, from a visitor photo of January 2026.
 # The cricket ground: rubble walls seen in the athletic meet photos of October 2026 and on the satellite picture. Where the gates are is an estimate, except the one at the end of the tennis road.
 dict(id='gfoot', k='wire', h=3.6, src='v26', w=[[[76.6, 258.8], [146.8, 273.4], [148.3, 276], [147.9, 375.7], [62, 373.8], [52.8, 367.6], [58.9, 340.6], [61.7, 322.8], [65.8, 303.6], [69.7, 284.4], [73.9, 267.5], [76.6, 258.8], [77.2, 247]]],
      gates=[dict(x=94.4, z=262.5, on=0, w=4, out=[.203, -.979], side=1, leaf='bars', seat=0)]),
 dict(id='gcric', k='stone', h=1.75, src='sat', w=[[[52.8, 367.6], [32, 365.2], [11, 356.8], [-27, 351], [-42, 347.8], [-61, 345.2], [-96, 337], [-118.8, 327.2], [-121.2, 309], [-120.7, 284], [-114.7, 254], [-107.6, 212], [-106, 197.4]], [[77.4, 240.8], [77.2, 247]]],
      gates=[dict(x=77.3, z=243.9, on=0, w=4.2, out=[1, 0], side=1, leaf='bars', cab=[81.4, 238.4, 0, '#e8e4da'], seat=0)]),
 dict(id='gnorth', k='stone', h=1.6, src='sat', w=[[[-67.6, 102.2], [-66.4, 93.6], [-50, 93.8], [-18, 100.2], [14.2, 102.9], [27.4, 112.6], [44, 124], [58.6, 137], [73, 148.4], [97.2, 151.8], [91.2, 192.6], [86.2, 201], [77.7, 240.6]]],
      gates=[dict(x=-36, z=96.6, on=0, w=4, out=[.19, -.98], side=1, leaf='bars', seat=0)]),
 dict(id='h69', k='stone', h=1.9, src='sv14', w=[[[493.5, 150], [493.5, 207.4], [588.2, 207.4], [587.6, 180], [585.6, 128], [586.9, 100], [586.6, 54.5], [513, 54.5], [513, 128], [493.5, 150]]],
      gates=[dict(x=537, z=207.4, out=[0, 1], side=1, cab='#9db7cf', board=1, num='6', leaf='bars')]),
 dict(id='h8', k='panel', h=2.0, src='sv14', w=[[[445.8, 268], [447.6, 222.2], [549.6, 222.4], [549.6, 291.8], [441.8, 293.2]], [[438.6, 292.7], [441.8, 293.2], [441.9, 273], [445.8, 272.4], [445.8, 268]]],
      gates=[dict(x=544.4, z=222.4, on=0, w=4.2, out=[0, -1], side=1, cab='#a63d2c', board=0, num='8', leaf='bars')]),
 dict(id='h5', k='stone', h=1.9, src='v22', w=[[[302, 170], [318, 172], [352, 173], [361.8, 179.5], [361.4, 212], [357, 236], [354.6, 247.4], [351, 249]]],
      gates=[dict(x=361.4, z=209, on=0, w=3.6, out=[1, 0], side=1, cab=[373.6, 214.6, 90, '#3f74b5'], arch=1, num='5', leaf='bars')]),
 dict(id='auro', k='barb', h=1.9, src='sv14', w=[[[549.6, 47.8], [560, 46.3], [582, 40.3], [600, 34.6], [605, 28.8], [613, 28.8], [613.4, 35.3], [645, 35.3], [668, 41], [674.5, 41]]],
      gates=[dict(x=609, z=29.3, out=[-.35, 1], side=1, cab='#4a7ab8', board=1, leaf='bars')]),
 dict(id='gargi', k='grill', h=2.0, src='sv14', w=[[[46, -163.6], [57, -163.6], [100, -153.6], [153, -142.3], [154.4, -135], [161, -135], [163.4, -140.4], [181, -137], [244, -122], [246, -118.6], [254, -118.6]]],
      gates=[dict(x=50.5, z=-163.6, out=[0, 1], side=-1, leaf='disc'), dict(x=157.6, z=-135, out=[0, 1], side=-1, cab='#4a7ab8', board=1, leaf='disc'), dict(x=250, z=-118.6, out=[0, 1], side=1, cab='#8fa3b4', leaf='disc')]),
 dict(id='h1', k='stone', h=1.9, src='sat', w=[[[194.4, 8], [194.4, 57.6], [198.2, 57.6]], [[204, 57.6], [207, 57.6]]], gates=[dict(x=194.4, z=46, out=[-1, 0], side=-1, cab='#c98a80', leaf='bars', num='1')]),
 dict(id='h2', k='stone', h=1.9, src='est', w=[[[166, 60], [166, 128]]], gates=[dict(x=201, z=57.6, out=[0, -1], side=-1, leaf='bars', num='2', board=0)]),
 dict(id='h2s', k='grill', h=1.8, src='est', w=[[[166, 128], [167.5, 134.5], [262, 131.5]]], gates=[]),
 dict(id='h3', k='grill', h=1.8, src='est', w=[[[169, 196.6], [166.5, 196], [166.5, 150], [262, 147.5]]], gates=[dict(x=169, z=199, out=[-1, 0], side=-1, cab='#c98a80', leaf='bars', num='3', board=0)]),
 dict(id='h3s', k='stone', h=1.8, src='sat', w=[[[166.5, 219], [184.6, 226], [184.6, 236.9], [239, 236.9], [239, 212]]], gates=[]),
 # Hostel 4: white pillars with red caps, rubble wall and a white cabin inside the gate, as in a visitor's 360 picture of December 2022; a second iron gate stands at the end of its lane
 dict(id='h4', k='stone', h=1.95, src='v22', w=[[[371.4, 212.6], [371.4, 255.4], [378.6, 255.4]], [[384.6, 255.4], [389, 255.4], [389, 263.8]], [[371.4, 255.4], [371.4, 264.3], [377, 264.3]], [[382, 264.3], [389, 263.8], [417.4, 263.6]], [[423.6, 269.6], [423.6, 286.3], [411.5, 286.3]], [[315.2, 298], [315.2, 338]]],
      gates=[dict(x=381.7, z=255.4, out=[0, -1], side=1, leaf='bars', white=1, board=0), dict(x=379.5, z=264.3, on=0, w=3.5, out=[0, -1], side=1, cab=[384, 267.4, 180, '#c2605a'], leaf='none', white=1, num='4', board=0, seat=[383.6, 262.3, 0])]),
 dict(id='h7', k='stone', h=1.9, src='sat', w=[[[541.4, 294], [541.4, 364]], [[434.7, 300], [427.4, 317.1], [421.2, 330.2], [412.9, 338.2], [399.9, 346.4], [393.8, 351.2]]],
      gates=[dict(x=434.3, z=295.8, out=[-.73, -.68], side=1, cab=[435.6, 303.4, 25, '#b9b4a6'], leaf='bars', num='7', board=0)]),
 dict(id='h11', k='grill', h=1.9, src='est', w=[[[11.8, -266.2], [15.4, -285], [18, -302], [20.6, -317]], [[11.8, -266.2], [48.4, -258.4]], [[53.6, -257.4], [66, -257], [72, -265], [84, -267.8]]],
      gates=[dict(x=51, z=-257.9, on=0, w=4.2, out=[.2, 1], side=-1, cab='#c98a80', board=1, leaf='disc')]),
 dict(id='acharya', k='stone', h=1.9, src='est', w=[[[388, -343.5], [397, -343.5]], [[404.4, -343.5], [411.4, -343.5]]], gates=[dict(x=400.7, z=-343.5, out=[0, -1], side=1, cab='#8fa3b4', leaf='bars', seat=0, board=0)]),
 # Chandrashekhar: the 2026 picture shows a square white cabin with a line across the road beside it, and the wall running away south-east
 dict(id='h16', k='grill', h=1.9, src='sat', w=[[[691.4, 41.4], [694.5, 43.8], [700, 50.6], [706.6, 58.2], [712, 68], [720, 83.5]]], gates=[dict(x=683.7, z=38, out=[0, 1], side=1, cab=[690.2, 38.4, 90, '#e8e4da'], leaf='bars', board=1)]),
 dict(id='h16w', k='panel', h=2.1, src='sat', w=[[[720, 83.5], [760, 67.2], [800, 47.4], [815, 39.5], [815, -88], [806.5, -90.5], [732.4, -87.2]]], gates=[]),
 dict(id='h15', k='grill', h=1.9, src='sat', cut=[[[556.5, 223.3], [651, 223.3]], [[673, 222.8], [698, 222.8]]], w=[[[557, 223.3], [651, 223.2], [672.6, 222.8], [697, 222.8]]],
      gates=[dict(x=655.6, z=223, on=0, w=5, out=[0, -1], side=1, seat=0, leaf='bars'), dict(x=669.8, z=222.8, on=0, w=5, out=[0, -1], side=1, cab=[663.2, 226.8, 0, '#e8e4da'], seat=[665.3, 224.6, 0], leaf='bars', board=1)]),
]
# Solid things modelled by hand that nothing else may stand in: outlines, and rounds of x, z, radius
P['blocks'] = [[[-86.3, -228], [-89, -226.7], [-85.9, -219.8], [-87.4, -214.5], [-88.9, -209], [-90.3, -205.6], [-94.4, -202.4], [-92.6, -199.7], [-81, -198], [-74, -206], [-74, -224]],
 _hall, VT((-4.2, 30), (4.2, 30), (4.2, 64), (-4.2, 64)), OT((-5, -.5), (-17.6, 17), (-15, 36.5), (15, 36.5), (17.6, 17), (5, -.5)),
 PT((-26, -7.4), (-16, -7.4), (-16, 2), (-26, 2)), PT((16, -7.4), (26, -7.4), (26, 2), (16, 2)), PT((-8.8, -3.8), (8.8, -3.8), (8.8, 5), (-8.8, 5)), PT((-4.6, -25.4), (4.6, -25.4), (4.6, -3), (-4.6, -3)), PT((-61.4, -23.4), (-53.8, -23.4), (-53.8, -16), (-61.4, -16)), PT(*PCOURT)]
P['rounds'] = [[-96.7, -211.3, 2], [-102.9, -212.7, 1.4], [-102.1, -209.2, 1.4], [-98.9, -205.9, 1.4], [-94.6, -207.2, 1.4], [-91.9, -212.2, 1.4], [-97.6, -216.6, 1.4], [-92.6, -217, 1.4], [-124.3, -191.9, 2.4], [-128.8, -197.4, 1.9], [-133, -191.4, 3]]
# Trees seen in the shopping court and its garden: x, z, kind (2 acacia, 0 neem), size
P['trees'] = [*[[*PT((a, -30.9))[0], 0, .5 + .04 * (i % 4)] for i, a in enumerate((-46, -38, -30, -21, -12, 9, 18, 28, 38))], [*PT((-21.5, -15.5))[0], 0, 1.35], [*PT((-32, -8.5))[0], 0, .85], [*PT((31.5, -10.5))[0], 0, 1.3], [*PT((-47, -6))[0], 0, .7], [107.8, 152.4, 3, 1.5], [139.1, 152.8, 0, 1.25], [131.7, 161.4, 2, 1.35], [99.9, 181.5, 3, 1.75], [102.4, 189.4, 3, 1.2], [142.4, 191.8, 3, 1.35], [139, 188.2, 0, .8], [149.3, 201.4, 0, .75], [150.6, 172.8, 0, 1], [149.8, 178.4, 0, 1.05], [152.2, 162.4, 0, .6],
 # small trees really standing near Pratap Sthal; none of them reaches the helicopter
 [-239.6, 74.4, 0, .5], [-245.4, 83.4, 0, .45], [-242, 90.6, 0, .5], [-232, 97.2, 0, .55], [-193.4, 100.6, 0, .55],
 # along the back of the cricket steps and between the two grounds
 [-62.4, 203.6, 0, 1.25], [-45.4, 206.8, 0, .85], [-8, 214.4, 0, 1], [5.6, 218, 0, 1], [13.6, 220, 0, .95], [20.6, 222, 0, .9], [41, 227.6, 0, .75], [52, 229.6, 0, 1.1], [59, 232.6, 0, 1.1],
 [70.9, 273.6, 0, 1], [66.2, 295, 0, 1.15], [61.8, 313, 0, 1.2], [62, 320, 0, .9], [57.6, 332.6, 0, 1.05], [55.8, 341.6, 0, 1],
 [-94.4, -220.4, 2, 1.25], [-109.6, -216.6, 0, .95], [-93.6, -229.4, 0, .8], [-111.6, -204.6, 2, 1.2], [-101.8, -196.6, 2, 1.25], [-137.3, -187.9, 0, .95], [-126.3, -185.6, 0, .9], [-117.6, -198.8, 2, 1.1]]
P['clear'] = [[*PT((0, -12))[0], 21], [*PT((-34, -29))[0], 9], [*PT((-20, -28))[0], 9], [*PT((24, -30))[0], 9], [*PT((40, -29))[0], 8], [*PT((-50, -28))[0], 7], [*PT((-20, -4))[0], 13], [*PT((21, -4))[0], 13], [*PT((-57.6, -19.8))[0], 12], [*PT((-1, 24))[0], 15], [*PT((-33, -12))[0], 9], [16, -60, 26], [48, -56, 26], [78, -48, 26], [56, -94, 20], [38, -13, 13], [-323, -512, 12], [-215, 82, 29], [-226, 62, 14], [115, 165, 14], [127, 165, 14], [139, 165, 12], [115, 180, 12], [130, 182, 12], [142, 182, 10], [115, 193, 9], [127, 194, 11], [139, 197, 9], [125, 153, 12], [143, 154, 11], [81, 246, 9], [-36, 97, 6], [434, 294, 9], [428, 283, 8], [684, 40, 8], [381, 254, 7], [51, -256, 7], [167, 199, 6], [-101, -210, 17], [-88, -224, 9], [-127, -192, 11], [56, -122, 22], [-215, 82, 19], [-175, 82, 24], [-120, 118, 34], [-90, 110, 30], [-569, -234, 34], [-209, -247, 13], [391, 272, 9], [-168, -308, 9], [-457, 62, 32], [650, 243, 26], [-592, -306, 26], [660, 71, 27], [201, 257, 20], [74, 81, 30], [20, 65, 30], [700, 12, 20], [745, 10, 44]]
P['parking'] = [dict(k='cycle', x=371.2, z=224.7, r=90, n=16, rows=1), dict(k='moto', x=-588, z=-303, r=13, n=26, rows=2), dict(k='cycle', x=9, z=18, r=103, n=30, rows=2), dict(k='cycle', x=27.8, z=38, r=13, n=44, rows=2), dict(k='moto', x=54.9, z=28.6, r=103, n=24, rows=2), dict(k='car', x=-264, z=-167, r=103, n=14, rows=1), dict(k='car', x=-275, z=-120, r=103, n=15, rows=1), dict(k='car', x=202, z=-108, r=13, n=20, rows=1), dict(k='cycle', x=-217, z=125, r=103, n=52, rows=2), dict(k='moto', x=-254, z=-61, r=13, n=22, rows=2), dict(k='car', x=-546, z=-20, r=103, n=9, rows=1), dict(k='cycle', x=640, z=-14, r=8, n=24, rows=1), dict(k='cycle', x=105.5, z=-100, r=35, n=12, rows=1), dict(k='cycle', x=478, z=221, r=0, n=18, rows=1), dict(k='cycle', x=692, z=248, r=90, n=30, rows=2), dict(k='car', x=260, z=-258, r=103, n=11, rows=1), dict(k='moto', x=701, z=27, r=62, n=7, rows=1), dict(k='cycle', x=121, z=150.6, r=0, n=14, rows=1), dict(k='cycle', x=-330, z=-61, r=13, n=16, rows=1)]
# small things that stand about; build_world.py moves any that would be on a road, in a court or against a wall
P['benches'] = [[-446, 28, 166], [-463, 92, -14], [-344, -329, 166], [-296, -320, 166], [-310, -258, -14], [-60, -168, -14], [-20, -160, -14], [640, 6, 190], [668, 12, 100], [-246, -176, 166], [24, -121, 20], [100, -106, -14], [150, 152, 90], [-480, 58, 104], [699, -6, 40], [704, 34, -50]]
P['groups'] = [[131, 155], [150.4, 157], [118, 183.4], [110, 170], [586, 57], [477, 219], [178, 137], [-344, -60], [-297, -133], [-539, 88], [44, -126], [-205, 66], [-152, 88], [-470, 24], [-560, 206], [637, 226], [292, -16], [170, 70], [236, -98], [398, 268], [-240, 22], [116, 72], [700, 8], [694, 24], [646, -8], [-105.6, -206.2], [-99.6, -220.2], [-87.5, -233.4]]
P['starts'] = [['gate', 'Main Gate', -548, -241.8, -83], ['piya', 'Piya Milan Chowk', -146, -196, -57], ['pratap', 'Pratap Sthal', -229.5, 55, -126], ['prabha', 'Prabha Bhawan', -274, -199, 166], ['vltc', 'VLTC', 55, -135, 168], ['spice', 'Spice Square', 138, 144, -90], ['auro', 'Aurobindo Hostel', 612, 44, 330], ['chandra', 'Chandrashekhar Hostel', 668, 5, 262], ['aravali', 'Aravali Hostel', 640, 217, -90], ['h6', 'Hostels 6 and 9', 516, 216, -90]]
# Where dogs live: beside hostel gates (one was standing at Hostel 5's gate in a 2022 visitor picture), the canteen, Spice Square, the shopping court, lawns.
# build_world.py spreads more over the rest of the campus. Spots and numbers are guesses.
P['dogs'] = [[365.5, 217], [368, 203], [544, 211], [529, 203], [556, 210.4], [617, 43], [598, 31], [150, -127], [60, -150], [143, 199], [111, 183.6], [-352, -52], [-330, -58], [-302, -128], [-543, -212], [-178, 103], [-536, 92], [703, 27], [646, 213], [84, -116], [176, 262], [392, 262], [204, 118], [-20, 178],
 [-104.6, -217], [-106.6, -219], [-100.2, -203.4], [-91.4, -209.6], [-120.8, -188], [386.6, 260.6], [377, 270], [432.4, 301.6], [440.4, 304.4], [164.4, 205], [198, 55], [56, -262], [397, -340], [694.4, 47], [680, 50]]
# Public cycle stands (invented: MNIT is not known to run them). Name, then a rough spot; build_world.py finds free ground beside the road there.
P['stands'] = [['Main Gate', -540, -238], ['Prabha Bhawan', -300, -197], ['Library', -520, 100], ['Annapurna Canteen', -322, -106], ['Shopping Centre', -88, -238], ['VLTC', 42, -128], ['Gargi gate', 172, -128], ['Spice Square', 112, 148], ['Sports Complex', -48, 80], ['Tennis courts', 104, 252],
 ['Hostels 1 and 2', 186, 44], ['Hostel 3', 154, 206], ['Hostels 4 and 5', 388, 232], ['Hostels 6 and 9', 526, 214], ['Hostel 8', 552, 214], ['Aurobindo gate', 622, 44], ['Chandrashekhar', 700, 6], ['Aravali', 632, 216], ['Acharya Bhawan', 420, -298], ['Pratap Sthal', -238, 66], ['Mechanical', -412, 180], ['Maitri', 36, -248], ['Open Air Theatre', -166, 46], ['Back Gate', 284, 590]]
# Where the friends of the story stand: name, spot, and the point they face
P['spots'] = [['fountain', -100.6, -214.6, -96.7, -211.3], ['vltc', 50, -127, 40, -110], ['gargi', 153, -129, 157, -122], ['library', -517, 88, -524, 97], ['tennis', 106, 246, 104, 256], ['theatre', -158, 92, -170, 84], ['spice', 131, 150, 124, 144], ['auro', 620, 40, 622, 48], ['pratap', -238, 72, -232, 60], ['maingate', -541, -233, -548, -241], ['workshop', -352, 171, -356, 166], ['guest', -302, -418, -306, -423], ['canteen', -326, -101, -330, -106], ['volley', 12, 97, 11, 92], ['basket', 50, 118, 46, 112], ['cricket', 60, 250, 48, 262], ['football', 96.6, 267.6, 101, 277], ['kabaddi', 200.8, 248.6, 208.9, 256.9],
 ['vinodini', 241.8, -112.5, 246, -108], ['lawnseat', -451.8, 26, -446, 28], ['spiceseat', 146.5, 155, 150, 152]]
P['cones'] = [[-548, -234], [-548, -231], [-548, -237], [-545, -234.5], [693.5, 42.5], [694.5, 41], [-592, -286], [152, 156]]
# red clay pots marked MNIT, set in rows along kerbs and steps (Chandrashekhar forecourt from a visitor photo; the rest in keeping)
P['pots'] = [CH((702, 232), (724, 300), (724, 372)), CH((748, 222), (782, 254)), CH((782, 316), (779, 344), (812, 386)), [[34, -124], [62, -117]], [[104, 150.5], [118, 150.7]], [[141, 150.7], [153, 150.6]], [[-240, 60], [-233, 90]], [[617, 226], [640, 226]], [[636, -20], [652, -17]]]
P['hedges'] = [VT((-5.1, 36.6), (-5.1, 44.8)), VT((-5.1, 53.4), (-5.1, 59.6)), VT((5.1, 36.6), (5.1, 44.8)), VT((5.1, 53.4), (5.1, 59.6)), VT((-7, 35), (-20.5, 35)), VT((7, 35), (23, 35)),
 [[-138.6, -193.4], [-126.4, -203]], [[-469, 28], [-431, 35]], [[-484, 88], [-445, 95]], [[-258, -172.6], [-200, -160]], *[PT(*[(k * a, b) for a, b in L]) for k in (-1, 1) for L in ([(2.75, -4.8), (2.75, -8.6), (3.1, -10.4), (4.2, -12.6), (6.1, -14), (6.1, -19)], [(8.9, -3.6), (14.6, -3.6)])], PT((-6.4, -19), (-39, -19.2)), PT((-49.5, -30.9), (-3.5, -30.9)), PT((3.5, -30.9), (41.5, -30.9)), PT((6.4, -19), (36.6, -18.2)), [[-355, -66], [-322, -59]], [[30, -124], [38, -129], [48, -131], [58, -130], [66, -126], [72, -120]],
 PS((568, 372), (560, 385), (560, 450)), PS((596, 340), (612, 326), (640, 326)), PS((668, 326), (690, 326), (712, 342)), PS((735, 360), (750, 380)), PS((750, 440), (748, 465), (735, 478))]
# every parking row stands on a paved bay, not on grass
import math as _m
for q in P['parking']:
    c, n_ = q['k'], q['n']; w_, d_ = {'car': (n_ * 2.7 + .8, 5.5), 'moto': (n_ * .95 + .6, (q['rows'] - 1) * 2.6 + 2.6)}.get(c, (n_ * .72 + .5, (q['rows'] - 1) * 2.6 + 2.1)); r_ = -_m.radians(q['r']); C_, S_ = _m.cos(r_), _m.sin(r_)
    P['areas'].append(A('paved', [[round(q['x'] + a * C_ + b * S_, 2), round(q['z'] - a * S_ + b * C_, 2)] for a, b in ((-w_ / 2, -d_ / 2), (w_ / 2, -d_ / 2), (w_ / 2, d_ / 2), (-w_ / 2, d_ / 2))]))
json.dump(P, open(f'{R}/data/places.json', 'w'), indent=1, ensure_ascii=False)

S = json.load(open(f'{R}/data/building_styles.json')); S['extra'] = []
for i in ('w361528709', 'w361528729', 'w361528711', 'w361547846', 'w361528710', 'w361528732', 'w361547857', 'w361547858', 'w361547859', 'w361547861', 'w361547854', 'r5382271', 'w361528716', 'w361528703', 'r5382148', 'w361528720', 'w361547879', 'r5382268', 'w361547860'): S[i]['s'] = 'stone'
S['r5382272'] = dict(s='varun', f=3, src='photo', fh=3.4, r=2); S['w1066413482'] = dict(s='prabha', f=3, fh=3.2, src='photo', r=2); S['w1421920109']['r'] = 2; S['r5381977']['r'] = 5; S['w1421920205']['r'] = 4; S['w361514365']['r'] = 0
json.dump(S, open(f'{R}/data/building_styles.json', 'w'), indent=1)
