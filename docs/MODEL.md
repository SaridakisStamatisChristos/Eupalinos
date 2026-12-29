# The model

**S** = from a source below. **E** = my estimate. **G** = a rule of the game.

## The mountain (Samos)

| | Value | |
|---|---|---|
| Between the mouths | 1,036 m | S 1, 2 |
| Height of the mouths | 55 m | S 3 |
| Rock above the tunnel at the ridge | 167 m in the terrain | about 175 m where the crews met, in S 2 |
| Way round at tunnel height | about 2,440 m in right angles | S 3 gives 2,200 m at most, not in right angles |
| Bad ground, north side | from about 260 to 404 m | S: the north heading left its line at 243.5 m (2) or 273 m (1), and turned back near 400 m (2). Its width is E |
| Shape of the hill | Copernicus DEM GLO-30, posts 30 m apart | S 5. It measures the top of trees and buildings |
| Where the mouths are | two OpenStreetMap points, 1,020 m apart | S 6. The other 16 m is shared between the ends |
| Ground at the mouths | cut down from 63 and 59 m to 55 m, within about 60 m | E |

If the terrain cannot be loaded, Samos falls back to a smooth modelled dome, and the page says so.

Other names grow mountains with lengths of 760 to 1,300 m (G).

## Surveying errors (one standard deviation)

| | Value | |
|---|---|---|
| Aligning three marks by eye | 3.5 milliradians, more on long sights | E |
| Pole off plumb | 5, 8, 14 cm for 2.5, 6, 12 m poles | E |
| A right angle | 0.16° | E. Apostol (3) takes at least 0.1° |
| The square itself | 0.1°, the same at every corner | E |
| Rope | 0.4% of each leg | E |
| Carrying the line into the gallery | 3 milliradians a crew | E |
| A-frame level | 4 m span, 8 mm a reading, 1.5 mm lean | E |
| Water trough | 6 m span, 4 mm a reading, 0.4 mm lean | E. Apostol (3) discusses an 8 m levelling bow at 1 to 2 mm |

**Over the top.** Each pole is put in line with the two before it, so errors build up along the line. The trial line comes down beside the far mouth. The gap is measured and every pole is shifted in proportion, which leaves only the bends. Each crew faces the pole nearest its mouth.

**Round the side.** The route is a shortest path near the height of the mouths, allowing only right angles and charging for corners. The walk does end at the far mouth; only the notebook is wrong. The bearing is worked out from the summed legs, as Hero describes.

## Digging

| | Value | |
|---|---|---|
| Gallery | 1.8 by 1.8 m | S 1, 2 |
| Speed | 0.2 m a day for each crew, a third of that in mud | Between Kienast's 0.12 to 0.15 (1) and Zambas's 0.5 (2) |
| Letters on the wall | every 20.59 m | S 1. Zambas revises it to 20.56 (2) |
| Hearing picks | 12 m | S 1 |
| Hollow wall | under 3 m of rock | E |
| Turning underground | 0.4° plus 2% of the turn | E |
| Pacing, floor slope | 0.4%, 0.9 mm a metre | E |
| Net, higher roof, lower floor | 17 m, 2.5 m, 0.6 m | S 1 |
| 120 days to survey, 16 years to dig | | G |

Eupalinos bent both headings to widen the catch by 17 m. In the game one crew cuts a 17 m net and the other digs into it: the same idea, simplified. The galleries meet where their outlines touch in plan and overlap in height.

## The odds, the dots and the blame

- **Odds:** 400 simulated surveyors follow your plan, each with separate luck. Mud is not counted.
- **Green dots:** 700 or 1,200 simulated surveyors give your orders. Those who would have heard something you did not, or would have met already, fade. A test checks that the dots are honest: the true face falls in their middle half about half the time.
- **Blame:** the survey is run again with one source of error at a time. The parts add up to the whole miss.

## Where the sources disagree

- Kienast has the crews meet after at least eight years; Zambas allows at most four for the whole work.
- The old survey reported in 4 gives a built length about 21 m longer than the axis, and takes the levelling error to be 15 feet. The figure usually given for the step at the meeting point is 60 cm (3), used here.
- Goodfield and Toulmin thought Hero's route impossible on this ground (3). The game lets you try it.

## Sources

1. [Tunnel of Eupalinos](https://en.wikipedia.org/wiki/Tunnel_of_Eupalinos), Wikipedia, for Kienast's figures. I have not read Kienast's 1995 monograph itself.
2. C. Zambas, [More light in the tunnel of Eupalinos](https://publications.dainst.org/journals/am/article/view/4902/8679), *Athenische Mitteilungen*.
3. T. M. Apostol, [The Tunnel of Samos](https://calteches.library.caltech.edu/689/2/Samos.pdf), *Engineering & Science* 67:1 (2004).
4. [The Tunnel of Eupalinos](https://amerisurv.com/2009/04/11/the-tunnel-of-eupalinos/), *The American Surveyor*, for Kastenbein's survey.
5. Copernicus DEM GLO-30, © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. Fetched by `scripts/terrain.mjs`.
6. OpenStreetMap contributors, nodes 915625081 and 275565117, ODbL.
