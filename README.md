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
| Over the top, masts, one line | 2.8 m | 46% | 95% |
| Over the top, three lines, levelled twice | 2.4 m | 56% | 99% |
| Round the side, 7 m pillars, one walk | 5.5 m | 24% | 90% |
| Round the side, two walks, levelled twice | 4.2 m | 34% | 98% |

With these error sizes, going over the top wins, because few sights are needed while every right angle adds its own error. But the bigger lesson is the last column: **planning for the error does more than reducing it.** The error sizes are my estimates, so this is an argument, not evidence about what Eupalinos did.

One result I did not expect: walking Hero's route back again does not reveal a crooked square. Each corner repeats the same mistake in both directions, so the two walks agree and are both wrong. A leaning level is the opposite: there and back cancels it exactly.

## What is real

The length, the height of the mouths, the depth under the ridge, the length of the way round, the letters on the wall, the bad ground in the north, earshot, and Eupalinos' precautions come from published work. The shape of the hill is modelled on those figures; it is not a terrain survey. How well a man aims a pole is estimated. [Every number and where it comes from](docs/MODEL.md).

## Running it

No dependencies and no build step.

```
npm start      # then open http://localhost:8080
npm test
npm run report
```

Code: MIT. Typeface: GFS Neohellenic, Greek Font Society, SIL Open Font License.
