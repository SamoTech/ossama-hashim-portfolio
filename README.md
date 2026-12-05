# Ossama Hashim — Author Portfolio

**Live site: https://ossama-hashim.web.app**

The personal portfolio website of author and Android developer Ossama Hashim: his books, the Mandala Art coloring app, and Radio Atlas.

## Books

- *The Names Beneath the Static* — psychological thriller
- *My First Ancient Egypt ABC & Numbers Adventure* — children's book, ages 3–6
- *Little Dino Playtime: Big and Easy Dinosaur Coloring Book for Kids Ages 4–8*
- *Dinosaur Coloring Book for Kids Ages 4–8*
- *Extra Large Print Number Search Puzzle Book for Seniors: 100 Easy-to-Read Number Find Brain Games*

Book covers live under `public/covers/`. Author page: https://www.amazon.com/author/ossama.hashim

## Tech

- React + Vite + Tailwind CSS v4, with server-side rendering and prerendering
- Firebase Hosting (project `samotech-4f690`)

## Run it

```sh
npm install
npm run dev      # local dev server on port 3000
npm run build    # production build + prerender
npm run preview  # preview the production build
```

## Deploy

```sh
firebase deploy --only hosting --project samotech-4f690
```

Deployments go through the Firebase OAuth login flow (`firebase login --no-localhost`).
