# docs

- `diagram.png`: the data flow diagram, drawn in Claude Design and exported as an image.
- `diagram-brief.md`: the node and edge list the diagram is drawn from. `finance.py showcase` generates it from the private pipeline's structure.
- `manifest.json`: the public-safe structure and counts behind the README's marked blocks. Also generated.
- `demo/`: the live demo, plain HTML, CSS and JavaScript with invented data. Open `demo/index.html` in a browser. There is nothing to install or build.
- `index.html` and `.nojekyll`: set up GitHub Pages and send visitors to the demo.

Run the demo's tests from the top of the repo with `node --test tests/*.test.js`.
