# rubix2look
Practise application for 2 look OLL and 2 look PLL

Plain HTML, CSS and JavaScript. No dependencies and no build step: open `index.html`.

- **Learn**: every case on a 3D cube, move by move
- **Recall**: tap the algorithm from memory; the cube follows along
- **Drill**: setup moves and a timer for practising on your real cube
- **Solve**: a random last layer; recognise the case at each of the four steps

Progress is kept in the browser. Cases you find hard come up more often.

To change an algorithm, edit `js/algs.js`. Pictures and setups are computed from it.
Then check it with `node test/verify.js`.

To install it on a phone and use it offline, host the folder on any HTTPS static host
(GitHub Pages works) and choose "Add to Home Screen".
