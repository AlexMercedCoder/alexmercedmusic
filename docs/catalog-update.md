# Catalog update runbook

This is the local workflow for refreshing AlexMercedMusic.com in a fresh session. Work in `/home/alexmerced/development/content-and-media/website/2026/alexmercedmusic`. The GitHub repository is connected to Netlify; push validated source changes to `main` to publish them. Do not run a scheduled GitHub Action or deploy directly with the Netlify CLI for routine catalog updates.

## 1. Check the starting state

```sh
git status --short --branch
npm run validate:status
```

Preserve any existing uncommitted work. If the checkout is behind `origin/main`, update it before syncing. Install dependencies with `npm ci` only if `node_modules` is missing. `validate:status` compares committed source and catalog fingerprints with `local-index/validation-state.json`. A matching fingerprint means the existing content already passed validation; changed inputs need a new `npm run validate`.

## 2. Refresh the public sources and approved MP3 library

These three commands write different files and can run concurrently:

```sh
npm run sync:suno -- --write
npm run sync:youtube -- --write
npm run sync:mp3
```

The Suno sync walks the entire public profile and every public album. It checks that the number of clips received matches Suno's total and reports additions, removals, and metadata changes. It updates `src/data/suno-songs.json`, `src/data/suno-covers.json`, `src/data/suno-playlists.json`, the album ID registry, and the catalog date. The YouTube sync updates `src/data/youtube-metadata.json` with Shorts, videos, dates, thumbnails, and runtimes. A sync that finds no changes may leave its file untouched.

The approved MP3 source is `/home/alexmerced/development/music/mp3`. `sync:mp3` uploads new or changed files to Cloudflare R2 and records their paths, checksums, sizes, and URLs in `src/data/mp3-uploads.json`. It can be rerun after an interruption and skips unchanged files. **Never use `suno-fuel` or `sumo-fuel` as `MP3_SOURCE`, or copy files from them into the approved library for a website update.** Those folders hold production inputs, not public downloads. Do not run `sync:youtube-mp3` as part of a routine update; downloading a YouTube stream is a separate, explicit task and only original songs should be downloadable.

Inspect `git diff --stat` and the sync output before building. Check new albums, changed titles, and new YouTube uploads. Keep distinct recordings separate even when titles match.

## 3. Match MP3s and videos

If Suno or YouTube data changed, rebuild first so `dist/catalog.json` contains the latest song identities:

```sh
npm run build
npm run match:mp3
```

`match:mp3` writes `src/data/mp3-matches.json`. It prefers an embedded Suno ID, then a YouTube ID, and uses title and runtime only when they identify one song. Review every `AMBIGUOUS` and `UNMATCHED` line. An unmatched upload can still appear on `/downloads/`, but it has no song-page button. Five older unmatched files have historically remained in the manifest; report any **new** unmatched file rather than silently guessing. The manifest keeps every local filename; the site displays identical audio hashes only once.

Video links are built from `src/data/youtube-metadata.json` and song titles. Check that new videos and Shorts have the intended `songIds` in `dist/catalog.json`. For a title collision or unusual video title, verify the Suno ID, runtime, and recording before adding an alias or a verified match in `src/data/catalog-model.ts`. This also controls the related-media links on song pages.

## 4. Validate counts, links, and indexes

```sh
npm run validate
npm run validate:status
git diff --check
```

`validate` checks TypeScript, builds the site, verifies song and video pages, album art, source links, structured data, counts, and WebMCP tools. It regenerates `local-index/website-songs.csv`, `local-index/published-suno-songs.csv`, and `local-index/validation-state.json`. Commit all three when they change. The ignored `.catalog-cache/social-images/` directory reuses unchanged social images, so do not clear it between routine updates.

Read `dist/catalog-summary.json` for the final site totals. The home, Suno, songs, videos, and downloads pages derive their counts from catalog data. Spot-check their rendered HTML when counts changed. For each new MP3, confirm its song page contains the download URL and that the Cloudflare URL returns HTTP 200. The download count represents distinct audio hashes, which can be lower than the number of local filenames.

If no catalog or MP3 data changed, stop without a commit. A build can still refresh `src/data/top-songs.json` from live site activity; include that snapshot with a real catalog update, but do not publish solely because the activity snapshot changed unless requested.

## 5. Publish through GitHub and verify production

Review `git status --short`, stage the intended files, commit, and push to `origin/main`. The connected Netlify site will build from that commit. Use `netlify status --json` to identify the site and inspect its deploy status, or check the Netlify project. Wait for the matching Git commit to reach `ready`.

Finally, compare `https://alexmercedmusic.com/catalog-summary.json` with the local summary, open a representative new song or album page, and verify a new MP3 button. A successful local build or Git push alone does not prove the new catalog is live.

`npm run sync:spotify -- --write` is available when Spotify releases need updating; it is not part of the routine Suno, YouTube, and MP3 pass.
