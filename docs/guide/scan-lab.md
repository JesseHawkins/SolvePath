# Scan Lab {#guide.scan-lab}

Scan Lab is for testing how well scanning works: other ways to scan, calibrating the camera, and checking a scan against a known cube. To scan your cube for solving, use **Scan** instead. Open it from **Diagnostics**, under **Testing tools**.

## Scanning a cube {#feature.scan-lab}

Open **Scan Lab** from **Diagnostics** and press **Turn on the camera**. Your browser will ask if SolvePath may use the camera. The video stays on your device: nothing is recorded, saved, or sent.

Press **Start scan**, then follow the words under the picture.

- While the cube isn't lined up with the guide, the picture has a **red** tint and says "Not lined up yet". The words under the picture tell you what to fix: move it to the middle, closer, back, or turn it to match the lines. A thin dashed outline shows where we see the cube.
- When it's lined up, the tint turns **green**, the guide turns green, and it says "Lined up".

We only take a picture when the cube is lined up and still. Accuracy comes first, so it's slower on purpose. After each picture, the screen flashes white. Then move the cube on: we wait until it has left the guide, and we never take the same view twice.

The little speed number shows how long each picture takes to read. Lower is better.

## How to scan: two corners or six sides {#settings.scan.method}

- **Two corners** (the usual choice, and the fastest): two pictures, each showing three sides at once.
- **Six sides**: six pictures, one side at a time.

## Scanning with two corners {#scan.corners}

1. Hold the cube so **one corner points at the camera**. You see three sides: one on top and two below. A hexagon with a grid on each side shows where the cube goes. Fit the cube into it, square by square.
2. When the first picture is taken, **turn the cube over** so the opposite corner (the one that was farthest from the camera) points at the camera. Now each side of the hexagon has a big letter in its middle square: the color of the center that goes there (**W** white, **Y** yellow, **G** green, **B** blue, **R** red, **O** orange). Turn the cube until its centers match the letters. If you show a corner that still has a side from the first picture, we tell you and wait.
3. Now we compare all the colors together. Both pictures show all six colors, and each color must turn up exactly 9 times, so this works even when two colors look alike, like red and orange.
4. If we're not quite sure about some stickers, we ask for **one more picture** of one side, straight on. A square grid shows where to hold it, with a big letter in the middle square for the color of that side's center. Turn the side any way you like.

To keep your fingers out of the way, hold the cube from behind, by the corner that points away from the camera. Upside down works too: one side on the bottom and two above.

**When we're not sure.** After the scan, squares with a dashed outline in "What we read" are ones whose color didn't fit well: a finger over them, a shadow, or a side washed out by a bright light. Then we say we're not sure, and we ask for one more side (the one with the most doubtful squares), up to three. Even light, without a lamp shining straight at one side, works best.

## When it's too dark {#scan.low-light}

In a dim room, the screen may be the only light. In a corner picture, the top side faces the ceiling, so it gets almost none, and its colors are too dark to read. When we see that, we tell you and switch to [six sides](#feature.scan-six-sides): each side straight on toward the screen, where it gets the most light. It's exactly the same as picking **Six sides** at the start. If you can, turn on a light instead: corners are faster.

## Testing: always ask for one more side {#settings.scan.always-extra}

The extra side picture only comes up when we're not sure, so it's hard to try on purpose. Turn on **For testing: always ask for one more side** (under "How to scan") to get one on every two-corner scan.

## Scan data {#scan.data}

After a two-corner scan, **Scan data** shows the colors the scan measured, as numbers. It has no pictures in it. If a scan comes out wrong, press **Copy scan data** and share it: we can replay that exact scan in a test and fix the problem.

## Scanning with six sides {#feature.scan-six-sides}

We ask for the sides one at a time, by color: green, red, blue, orange, white, then yellow. These are the same steps we switch to [when it's too dark](#scan.low-light).

For each side, a square **grid** in the middle of the picture shows the color of the center we want (with its letter), and a bar above the grid shows the color of the side that goes **at the top**. Turn the cube until both match, and hold it so the side fills the grid, square by square. We take the side when it's lined up, straight toward the camera, and still. The progress box counts the sides: "Side 1 of 6", and so on.

## Taking pictures: automatic or manual {#settings.scan.capture-mode}

- **Automatic** (the usual choice): when the cube is lined up, we count down 3, 2, 1, half a second each. Keep it still. If it moves out of the grid, the count stops and starts again when it's back. Then the screen flashes white: that side is done.
- **Manual**: when the grid turns green, press **Space** (or the **Take picture** button) with your free hand. If it isn't lined up yet, nothing happens and we tell you.

## How to hold and turn the cube {#scan.grip}

Keep your fingers off the side you're showing.

- **Corners:** hold the cube from behind, by the corner that points away from the camera.
- **Sides:** hold the cube by its back, or by the edges of the sides you aren't showing. Between pictures, turn the cube any way you like to find the next color, then match the top bar.

## Checking a scan {#scan.check}

Want to know if a scan is right? Press **Give me moves**. Start with a solved cube, white on top and green facing you, and do those moves. Then scan it. We'll tell you if the scan matches the cube you made.

To check more scans in a row without solving the cube each time, press **Next check: more moves from here** after a scan. Do the new moves on your cube as it is, and scan again. We count how many scans were right.

## Which camera {#settings.scan.camera}

Pick the camera to scan with:

- **Front camera (facing you)**, the usual choice: hold the cube up to the screen and watch yourself line it up.
- **Back camera**: hold the phone in one hand and point it at the cube in your other hand (or have someone else hold the phone). The picture isn't shown like a mirror, so it looks just like what you see.
- If your device has more than two cameras (like several back lenses, or a webcam plugged into a computer), each one is listed by its name. Some browsers, like Brave, hide the names to protect your privacy, so they show as "Camera 1", "Camera 2", and so on.

You can switch while the camera is on. Your choice is saved on this device, and we remember the [mirror setting](#settings.scan.mirror-preview) and [camera picture](#settings.scan.flip) for each camera. Either camera reads the cube the same way.

## Camera picture {#settings.scan.flip}

Some cameras and webcam apps flip the picture left to right. For a cube with the usual colors, we can work this out from the colors by ourselves ("Work it out from the colors").

**Check left and right** finds out for sure: hold the cube up, and when we say so, move it to your right. We remember the answer for that camera on this device.

## Mirror picture {#settings.scan.mirror-preview}

"Show the picture like a mirror" flips only what you see on the screen, so moving the cube to your right moves it to the right on screen too. It doesn't change how we read the cube. It starts on for the front camera and off for the back camera, and each one remembers your choice.
