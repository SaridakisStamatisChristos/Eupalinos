# Eupalinos

Around 550 BC, on Samos, two crews dug a tunnel of about a kilometre through a mountain, one from each side, and met in the middle. Nobody wrote down how the line was set out.

Here you survey the mountain with ancient tools, send two crews into the dark, and find out whether your tunnels meet. **[Start on Samos](https://saridakisstamatischristos.github.io/Eupalinos/)**

![The mountain turned to glass, with both tunnels inside it](docs/reveal.png)

## How it goes

1. **Survey.** Carry a direction from one mouth to the other: over the top with a line of poles, or round the side in right angles, as Hero of Alexandria later described. Then level the two mouths. Every pole, corner and reading adds a small error. You never see the errors, only how far your own measurements disagree. You can take the pole sights with your own eye.
2. **Dig.** You see each crew's notebook: where it *believes* it is. There is bad ground in the way. You can go round it, stop and listen for the other crew's picks, cut the roof higher, or cut a net across the line for the other crew to run into, which is in essence what Eupalinos did.
3. **Open the mountain.** The rock turns to glass. You see both tunnels, how far off you were, and which mistake did it.

The whole game fits in the address, so a link reopens the same tunnel. Any name other than Samos grows a mountain of its own.

## What the model says about Samos

500 surveyors for each plan (`npm run report`):

| Survey | Typical sideways miss | Meet by digging straight | Meet with a 17 m net |
|---|---|---|---|
| Over the top, masts, one line | 3.7 m | 35% | 93% |
| Over the top, three lines, levelled twice | 2.8 m | 51% | 99% |
| Round the side, 7 m pillars, one walk | 6.3 m | 21% | 85% |
| Round the side, two walks, levelled twice | 4.7 m | 33% | 97% |

With these error sizes, going over the top wins, because few sights are needed while every right angle adds its own error. But the bigger lesson is the last column: **planning for the error does more than reducing it.** The error sizes are my estimates, so this is an argument, not evidence about what Eupalinos did.

One result I did not expect: walking Hero's route back again does not reveal a crooked square. Each corner repeats the same mistake in both directions, so the two walks agree and are both wrong. A leaning level is the opposite: there and back cancels it exactly.

And one thing the real hill shows: on 30 m terrain, a single 6 m tower on the ridge, about 630 m from the north mouth, can see both mouths, but only if each is marked by a pole 12 m high. With 5 m marks the tower would have to be over 30 m. A few metres of error in the terrain would change those heights, so take them as rough.

## What is real

The length, the height of the mouths, the depth under the ridge, the length of the way round, the letters on the wall, the bad ground in the north, earshot, and Eupalinos' precautions come from published work. The hill is the real Mount Kastro, from satellite measurements 30 m apart, downloaded when the site is built. If they cannot be loaded, the page uses a modelled hill and says so. How well a man aims a pole is estimated. [Every number and where it comes from](docs/MODEL.md).

## Running it

The page has no dependencies and no build step. Without the terrain it runs on the modelled hill.

```
npm start      # then open http://localhost:8080
npm test
npm run report
```

For the real Kastro: `npm ci`, then `npm run terrain`.

Terrain: Copernicus DEM GLO-30, © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. Tunnel mouths: © OpenStreetMap contributors, ODbL.

Code: MIT. Typeface: GFS Neohellenic, Greek Font Society, SIL Open Font License.
