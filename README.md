# Berlayar C1A Apartment Explorer

An interactive, orthographic 3D model of the Berlayar C1A 4 Room Type 1(H) unit. The shell follows sheet 1 of the supplied floor plan. Furniture and finishes interpret the supplied interior collage. Furniture, wall heights and some building details are approximate. The source plan lists 90 m² including the A/C ledge and 86 m² internal floor area.

## Run locally

From this folder, run `python3 -m http.server 3000` and visit `http://localhost:3000` in a browser with WebGL 2. A local HTTP server lets the browser load the JavaScript modules.

## Deploy to GitHub Pages

1. Put the contents of this folder, including `.nojekyll`, at the root of a GitHub repository.
2. In **Settings → Pages**, choose **Deploy from a branch**, then select the branch containing the site and **/ (root)**.
3. Open the Pages URL displayed by GitHub. All app paths are relative, so project URLs under a repository subpath work directly.

The site ships with its own scripts and fonts. It requires no build, package installation, external asset requests, or backend.

## Controls

Drag to orbit and scroll or pinch to zoom. Top view switches drag to pan. Choose a room from the sidebar or a label on the model to move the camera. The reset button goes back to the entire apartment in the current camera mode. Full walls changes the cutaway wall sections to their full illustrative height in isometric mode. With the model focused by keyboard, use the arrow keys, plus, minus, and Home.

Three.js is available under the MIT license in `vendor/LICENSE`. DM Sans and Playfair Display have their respective font licenses in `assets/`.
