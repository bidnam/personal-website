# Bidnam Lee - Portfolio Website

Personal portfolio featuring an interactive 3D terrain navigation built with Three.js.

## Concept

The "rugged landscape" metaphor from strategy (navigating complex competitive terrain) becomes a literal interface. Each peak represents a section of the site - hover and click to explore.

## Features

- An illustrated 3D land that turns slowly, casts moving shadows and opens along its layers
- Drag to turn, scroll to open, click a mountain to enter its page
- The same land travels with you between pages
- Responsive design

## Development

No build step. The scripts are modules, so the site needs a local server:

```bash
python3 -m http.server 8000
```

## Deployment

Static files - deploy to GitHub Pages, Netlify, Vercel, or any static host.

## Tech

- Three.js for 3D rendering
- Custom GLSL shaders for the drawn land
- Vanilla HTML/CSS/JS
