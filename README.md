# IEEE WATT website

[IEEE WATT at UCLA](https://ieeewatt.com/) is a static website. Handlebars templates are rendered into HTML at build time. The published directory contains only the generated pages and their referenced local styles, scripts, fonts, and media.

## Local preview

Use Node.js 24 or newer.

```sh
npm ci
npm start
```

Open http://localhost:5000/. Restart the preview after editing templates, styles, or site data to rebuild the pages.

## Editing

- Page content lives in `views/`, with common layout components in `views/partials/`.
- The public board roster and house scores live in `scripts/site-data.js`.
- Edit `public/css/style.css` for styling and `public/js/interactions.js` for browser interactions.
- Only media referenced by a page or stylesheet is included in the generated public output.

## Static deployment

Run `npm run build` to generate `dist/`. Vercel is configured to serve that directory as static files. The local preview server is used only for development.

The site does not accept form submissions or store visitor information. The homepage calendar loads Google only after a visitor selects Show calendar. Calendar, photo album, video, newsletter, social media, and donation links open services when selected by a visitor. Fonts, styles, scripts, and displayed media are hosted locally. The contact page links to WATT's public email address.
