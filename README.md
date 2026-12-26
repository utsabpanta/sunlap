# Sunlap

A car racing game for kids and adults that runs in the browser, on a phone or a computer. Every race is one day long: it starts at sunrise, and the last lap is driven at night with the headlights on.

![Four moments in Sunlap](picture.png)

Play it at [utsabpant.com/car-race](https://utsabpant.com/car-race/), or open `sunlap.html` in any browser. It is one file and needs nothing else.

## Ways to play

- **Race:** three laps against five rivals, who can be gentle, quick or fierce
- **Five-race cup:** all five tracks, with points
- **Time trial:** you against the clock, then against a see-through copy of your best drive
- **Two players:** one computer, split screen. Each player picks their own car and level of help

**Easy** driving keeps the car on the road by itself, so a small child can finish a race. **Full control** gives you the brakes and lets the car slide.

## Controls

| | One player | Player 1 of 2 | Player 2 of 2 |
|---|---|---|---|
| Drive | Arrows, or W A S D | W A S D | Arrows |
| Slide (full control) | Space | Space | Slash |
| Boost | X. In easy driving, Space | E. In easy driving, Space | Enter |

C changes the camera, P pauses and M turns the sound off. On a phone the buttons are on the screen, and the car goes by itself.

Catch the little suns to fill the boost. In full control, hold a slide through a bend and let go for a push.

## Code

- `src/tracks.js`: the five circuits, and where a car is on them
- `src/sim.js`: the race, with no drawing in it: cars, rivals, laps, boosts
- `src/world.js` and `src/cars.js`: every place and car, built from triangles by code
- `src/day.js` and `src/render.js`: the light through the day, and the WebGL drawing
- `src/hud.js`: what you read while racing
- `src/audio.js`: engines, effects and music, made by the browser from numbers
- `src/main.js` and `src/page.html`: menus, controls, cameras and saving

Run `npm install`, then `npm run build`, then `npm test`. The tests drive every track with no drawing, then use the finished page in a make-believe browser.

## Art, sound and fonts

The cars, tracks, names, music and sounds are original. The fonts, Barlow and Barlow Condensed, are under the SIL Open Font License, in `licenses`.
