import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const catalog = JSON.parse(read('dist/catalog.json'));
const songIds = new Set(catalog.songs.map((song) => song.id));
const songSlugs = new Set(catalog.songs.map((song) => song.slug));
const songPages = new Set(catalog.songs.map((song) => song.pageUrl));
const albumIds = new Set(catalog.albums.map((album) => album.id));
const videoIds = new Set(catalog.videos.map((video) => video.id));
const youtubeIds = new Set(catalog.videos.map((video) => video.youtubeId));
const songMetaTitles = new Set();

assert.equal(catalog.schemaVersion, '2.2.0');
assert.match(catalog.updatedAt, /^\d{4}-\d{2}-\d{2}$/);
assert.equal(songIds.size, catalog.songs.length, 'Song IDs must be unique.');
assert.equal(songSlugs.size, catalog.songs.length, 'Song slugs must be unique.');
assert.equal(albumIds.size, catalog.albums.length, 'Album IDs must be unique.');
assert.equal(videoIds.size, catalog.videos.length, 'Video IDs must be unique.');
assert.equal(youtubeIds.size, catalog.videos.length, 'YouTube IDs must be unique.');
assert.equal(catalog.counts.songs, catalog.songs.length);
assert.equal(catalog.counts.albums, catalog.albums.length);
for (const [songId, slug] of [
  ['song:generated:hpmovg', 'goodbye-to-the-almost'],
  ['song:generated:1ghvtok', 'another-life'],
  ['song:generated:7h6q2q', 'one-more-step'],
  ['song:generated:1bnd9r0', 'hope-is-a-hand-at-your-shoulder'],
  ['song:generated:1ejo2gr', 'lives-i-never-lived'],
  ['song:generated:1t5bvj7', 'your-chair-in-the-hall'],
]) {
  assert.equal(catalog.songs.find((song) => song.id === songId)?.slug, slug, `${slug} must use its expected URL.`);
}
const renamedSongRedirects = read('dist/_redirects').trim().split('\n').map((line) => line.trim().split(/\s+/));
assert.ok(renamedSongRedirects.length >= 38, 'Renamed song links must remain available.');
assert.equal(new Set(renamedSongRedirects.map(([from]) => from)).size, renamedSongRedirects.length, 'Song redirects must have unique sources.');
for (const [from, to, status] of renamedSongRedirects) {
  assert.match(from, /^\/songs\/[a-z0-9-]+\/$/);
  assert.match(to, /^\/songs\/[a-z0-9-]+\/$/);
  assert.equal(status, '301');
  assert.ok(!songPages.has(`${catalog.site}${from}`), `${from} redirects away from a live song page.`);
  assert.ok(existsSync(new URL(`dist${to}index.html`, root)), `${from} redirects to a missing song page.`);
}
const songRedirectTargets = new Map(renamedSongRedirects.map(([from, to]) => [from, to]));
assert.equal(songRedirectTargets.get('/songs/hope-is-a-hand/'), '/songs/hope-is-a-hand-at-your-shoulder/');
assert.equal(songRedirectTargets.get('/songs/you-can-rest-here/'), '/songs/your-chair-in-the-hall/');
const mp3Uploads = JSON.parse(read('src/data/mp3-uploads.json'));
const mp3Matches = JSON.parse(read('src/data/mp3-matches.json'));
const uniqueMp3ByHash = new Map(mp3Uploads.files.map((file) => [file.sha256, file]));
assert.equal(catalog.counts.mp3Files, uniqueMp3ByHash.size);
assert.equal(catalog.counts.songsWithMp3, catalog.songs.filter((song) => song.downloads.length).length);
assert.equal(new Set(mp3Uploads.files.map((file) => file.sourcePath)).size, mp3Uploads.files.length);
assert.equal(new Set(mp3Uploads.files.map((file) => file.url)).size, mp3Uploads.files.length);
for (const file of mp3Uploads.files) {
  assert.ok(!file.sourcePath.split('/').some((part) => /^(?:suno|sumo)-fuel$/i.test(part)), `${file.sourcePath} is an excluded fuel file.`);
  assert.ok(file.url.startsWith('https://mp3.alexmercedcloud.com/tracks/'), `${file.sourcePath} has the wrong host.`);
  assert.match(file.sha256, /^[a-f0-9]{64}$/);
  assert.ok(file.sizeBytes > 0);
  const songId = mp3Matches[file.sourcePath];
  if (!songId) continue;
  const displayedFile = uniqueMp3ByHash.get(file.sha256);
  assert.equal(mp3Matches[displayedFile.sourcePath], songId, `${file.sourcePath} and its identical copy have different song matches.`);
  const song = catalog.songs.find((candidate) => candidate.id === songId);
  assert.ok(song?.downloads.some((download) => download.url === displayedFile.url), `${file.sourcePath} is not connected to its song.`);
}
for (const file of ['I Gave, I Took.mp3', 'Many Fins, One Sea.mp3', 'You Lean, I Catch.mp3']) {
  assert.ok(mp3Matches[file], `${file} needs a song-page download.`);
}
assert.equal(mp3Matches['You Lean, I Catch.mp3'], 'song:generated:ct7sox', 'You Lean, I Catch must use the 248-second Suno recording.');
const kindnessSong = catalog.songs.find((song) => song.id === mp3Matches['Kindness Wins.mp3']);
assert.ok(kindnessSong?.links.some((link) => link.url === 'https://suno.com/song/e4db4d29-513b-4c7e-8e18-1838ff6fd9f3'), 'Kindness Wins MP3 must link to its matching Suno recording.');
const healingSong = catalog.songs.find((song) => song.id === mp3Matches['The World Can Heal Again.mp3']);
assert.ok(healingSong?.links.some((link) => link.url === 'https://suno.com/song/1cac7ef3-f836-4df6-b574-008b67058f3f'), 'The World Can Heal Again MP3 must link to its matching Suno recording.');
const mercySong = catalog.songs.find((song) => song.id === mp3Matches['Mercy with a Backbone.mp3']);
assert.ok(mercySong?.links.some((link) => link.url === 'https://suno.com/song/c6c188bf-cc3c-41c5-a038-9e159d610c24'), 'Mercy with a Backbone MP3 must link to its matching Suno recording.');
const wreckingBallSong = catalog.songs.find((song) => song.id === mp3Matches['Friendly Face, Wrecking Ball.mp3']);
assert.ok(wreckingBallSong?.links.some((link) => link.url === 'https://suno.com/song/48d7cc18-0893-4ee9-b836-5c7e7f6fad4d'), 'Friendly Face, Wrecking Ball MP3 must link to its matching Suno recording.');
const downloadsPage = read('dist/downloads/index.html');
assert.ok(downloadsPage.includes(`Browse ${uniqueMp3ByHash.size} MP3 recordings`), 'Downloads page count is stale.');
for (const file of uniqueMp3ByHash.values()) assert.ok(downloadsPage.includes(file.url), `${file.sourcePath} is missing from downloads.`);
for (const title of ['Stacked Up', 'Work in the Ordinary', 'Because I Knew You', 'The Firm Edge']) {
  const song = catalog.songs.find((item) => item.title === title && item.links.some((link) => link.source === 'suno'));
  assert.ok(song?.downloads.length, `${title} needs its original-song MP3 download.`);
}
const sufjanCover = catalog.songs.find((song) => song.title.includes('To Be Alone With You (Sufjan Stevens Cover)'));
assert.equal(sufjanCover?.downloads.length, 0, 'The Sufjan Stevens cover must not offer an MP3 download.');
assert.equal(catalog.distributedReleases.length, 10);
assert.ok(catalog.distributedReleases.every((release) => release.title && release.released && release.trackCount > 0 && release.links.length > 0));
for (const release of catalog.distributedReleases) {
  for (const link of release.links) assert.equal(new URL(link.url).protocol, 'https:', `${release.title} has a non-HTTPS store link.`);
  assert.equal(release.tracks.length, release.trackCount, `${release.title} is missing Spotify track mappings.`);
}
const spotifyTracks = JSON.parse(read('src/data/spotify-tracks.json'));
assert.equal(spotifyTracks.length, 127);
assert.equal(new Set(spotifyTracks.map((track) => track.id)).size, spotifyTracks.length);
for (const track of spotifyTracks) {
  const linked = catalog.songs.filter((song) => song.links.some((link) => link.source === 'spotify' && link.url === track.url));
  assert.equal(linked.length, 1, `${track.title} must link to exactly one song page.`);
  assert.ok(linked[0].albumLinks.some((album) => album.id === `spotify:album:${track.albumId}` && album.platform === 'Spotify'));
  assert.ok(catalog.distributedReleases.some((release) => release.tracks.some((item) => item.url === track.url && item.songId === linked[0].id)));
}
const spotifyOriginal = catalog.songs.find((song) => song.links.some((link) => link.url === 'https://open.spotify.com/track/7tk2vjN5FJJH8RdVGLNHyt'));
assert.equal(spotifyOriginal?.title, 'Eadd9 Improv', 'Solumn Thoughts must point to its original Eadd9 Improv recording.');
const spotifyTinRoof = catalog.songs.find((song) => song.links.some((link) => link.url === 'https://open.spotify.com/track/6Edh8bgB6YIlJe4pjhryQr'));
assert.ok(Math.abs((spotifyTinRoof?.durationSeconds ?? 0) - 202.76) < 1, 'The Spotify Tin Roof Weather track must select the matching take.');
const spotifyHope = catalog.songs.find((song) => song.links.some((link) => link.url === 'https://open.spotify.com/track/2hZla3Hvj8iVDFtde2LZN4'));
assert.equal(spotifyHope?.title, 'Hope', 'The otherwise unmatched Spotify song needs its own page.');
const spotifyVoiceReimagining = catalog.songs.find((song) => song.links.some((link) => link.url === 'https://open.spotify.com/track/2q19Zd3SJaCYhqrhjeRYhb'));
assert.equal(spotifyVoiceReimagining?.title, "The One Who Can't Be Love", 'The voice AI single needs its own version page.');
assert.ok(spotifyVoiceReimagining?.originalTrackId, 'The voice AI single must link to its acoustic original.');

for (const song of catalog.songs) {
  assert.equal(song.pageUrl, `${catalog.site}/songs/${song.slug}/`);
  assert.ok(song.links.length, `${song.title} must have a listening source.`);
  for (const link of song.links) {
    assert.equal(new URL(link.url).protocol, 'https:', `${song.title} has a non-HTTPS listening link.`);
    assert.ok(link.label && link.versionRole, `${song.title} has an incomplete source record.`);
  }
  if (song.originalTrackId) {
    assert.ok(songIds.has(song.originalTrackId), `${song.title} points to a missing original.`);
    assert.ok(songPages.has(song.originalPageUrl), `${song.title} has a missing original page.`);
    const original = catalog.songs.find((candidate) => candidate.id === song.originalTrackId);
    assert.ok(original.reimaginedTrackIds?.includes(song.id), `${song.title} is missing its reverse relationship.`);
  }
  for (const relatedId of song.reimaginedTrackIds ?? []) assert.ok(songIds.has(relatedId));
  if (song.acousticSourceId) {
    const source = catalog.songs.find((candidate) => candidate.id === song.acousticSourceId);
    assert.ok(source, `${song.title} points to a missing earlier song.`);
    assert.equal(song.acousticSourcePageUrl, source.pageUrl);
    assert.ok(source.acousticVersionIds?.includes(song.id), `${song.title} is missing its reverse acoustic relationship.`);
  }
  for (const versionId of song.acousticVersionIds ?? []) {
    const version = catalog.songs.find((candidate) => candidate.id === versionId);
    assert.equal(version?.acousticSourceId, song.id, `${song.title} has an invalid acoustic version.`);
  }
  for (const videoId of song.videoIds) assert.ok(videoIds.has(videoId), `${song.title} points to a missing video.`);
  for (const videoId of song.relatedVideoIds) assert.ok(videoIds.has(videoId), `${song.title} points to a missing related video.`);

  const pagePath = new URL(`dist/songs/${song.slug}/index.html`, root);
  assert.ok(existsSync(pagePath), `Missing built page for ${song.title}.`);
  const html = readFileSync(pagePath, 'utf8');
  const metaTitle = html.match(/<title>(.*?)<\/title>/)?.[1];
  const metaDescription = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  assert.ok(metaTitle && !songMetaTitles.has(metaTitle), `${song.title} has a missing or duplicate page title.`);
  songMetaTitles.add(metaTitle);
  assert.ok(metaDescription && metaDescription.length <= 160, `${song.title} has an oversized meta description.`);
  assert.ok(!/<iframe[^>]+src=/.test(html), `${song.title} loads a third-party player before user intent.`);
  assert.ok(html.includes(`<link rel="canonical" href="${song.pageUrl}">`), `${song.title} has the wrong canonical.`);
  assert.ok(html.includes('BreadcrumbList'), `${song.title} is missing breadcrumb structured data.`);
  assert.ok(html.includes('MusicRecording'), `${song.title} is missing recording structured data.`);
  assert.ok(existsSync(new URL(`dist/social/songs/${song.slug}.png`, root)), `${song.title} is missing its social image.`);
  for (const link of song.links) assert.ok(html.includes(link.url.replaceAll('&', '&amp;')) || html.includes(link.url), `${song.title} is missing ${link.url}.`);
  for (const download of song.downloads) assert.ok(html.includes(download.url), `${song.title} is missing its MP3 download.`);
}

assert.equal(catalog.counts.videos, catalog.videos.length);
assert.equal(catalog.counts.shorts, catalog.videos.filter((video) => video.videoType === 'short').length);
assert.equal(catalog.counts.longFormVideos, catalog.videos.filter((video) => video.videoType === 'video').length);
assert.deepEqual(catalog.videos.find((video) => video.youtubeId === 'L4UEVSZhmeg')?.songIds, ['song:generated:ct7sox'], 'You Lean, I Catch video must use the matching Suno recording.');
const homeCountsPage = read('dist/index.html');
const sunoCountsPage = read('dist/suno/index.html');
const videoIndexPage = read('dist/videos/index.html');
assert.ok(homeCountsPage.includes(`Browse all ${catalog.counts.videos} Shorts and videos`), 'Home video count is stale.');
assert.ok(sunoCountsPage.includes(`Explore ${catalog.counts.sunoAlbums} official albums and ${catalog.counts.sunoPublished} public Suno generations`), 'Suno page counts are stale.');
assert.ok(videoIndexPage.includes(`Browse ${catalog.counts.shorts} Shorts first, followed by ${catalog.counts.longFormVideos} full videos`), 'Video page counts are stale.');
assert.ok(videoIndexPage.includes(`Showing ${Math.min(48, catalog.counts.shorts)} of ${catalog.counts.shorts} Shorts and ${Math.min(48, catalog.counts.longFormVideos)} of ${catalog.counts.longFormVideos} videos`), 'Initial video pagination count is stale.');
for (const id of ['3lN39vbrkb4', 'Jv1xXMAEa6E']) {
  assert.equal(catalog.videos.find((video) => video.youtubeId === id)?.songIds.length, 1, `${id} must link to Last Available Human.`);
}
for (const [videoId, title] of [['c_Kg2WO_qYk', 'Paper Planets'], ['ZJTd2JTliTM', 'The Hole in My Heart']]) {
  const video = catalog.videos.find((item) => item.youtubeId === videoId);
  assert.equal(video?.songIds.length, 1, `${videoId} must link to one song.`);
  assert.equal(catalog.songs.find((song) => song.id === video.songIds[0])?.title, title, `${videoId} must link to ${title}.`);
}
const tellMeEnoughVideo = catalog.videos.find((video) => video.youtubeId === 'wAuR5arEOlM');
assert.equal(tellMeEnoughVideo?.songIds.length, 1, 'Tell Me I’m Enough must link to one recording.');
assert.ok(catalog.songs.find((song) => song.id === tellMeEnoughVideo.songIds[0])?.links.some((link) => link.url.endsWith('/5bde2828-75c6-4a0f-ba52-d750d2bcbaf6')), 'Tell Me I’m Enough must link to the matching 122-second take.');
assert.equal(catalog.videos.find((video) => video.youtubeId === 'EqBibLHyLwQ')?.songIds.length, 1, 'Small, Impossible Sweetness must link to its song.');
assert.ok(catalog.counts.shorts > 0, 'The public YouTube Shorts inventory is unexpectedly empty.');
assert.ok(catalog.videos.length > 150, 'The public YouTube inventory is unexpectedly small.');
assert.ok(catalog.videos.filter((video) => video.relatedSongIds.length).length >= 140, 'Too few videos are connected to song records.');
for (const video of catalog.videos) {
  assert.equal(video.id, `video:youtube:${video.youtubeId}`);
  assert.equal(video.pageUrl, `${catalog.site}/videos/${video.youtubeId.toLowerCase()}/`);
  assert.ok(['short', 'video'].includes(video.videoType), `${video.youtubeId} has an invalid video type.`);
  assert.equal(video.watchUrl, video.videoType === 'short' ? `https://www.youtube.com/shorts/${video.youtubeId}` : `https://www.youtube.com/watch?v=${video.youtubeId}`);
  assert.ok(video.title && video.imageUrl && video.publishedAt && video.channelPosition > 0, `${video.youtubeId} has incomplete metadata.`);
  for (const songId of video.songIds) assert.ok(songIds.has(songId), `${video.title} points to a missing song.`);
  for (const songId of video.relatedSongIds) assert.ok(songIds.has(songId), `${video.title} points to a missing related song.`);
  const html = read(`dist/videos/${video.youtubeId.toLowerCase()}/index.html`);
  assert.ok(html.includes('VideoObject') && html.includes('BreadcrumbList'), `${video.title} is missing structured data.`);
  assert.ok(!/<iframe[^>]+src=/.test(html), `${video.title} loads YouTube before user intent.`);
  assert.ok(html.includes(video.watchUrl.replaceAll('&', '&amp;')) || html.includes(video.watchUrl), `${video.title} is missing its YouTube source.`);
  for (const songId of video.relatedSongIds) {
    const song = catalog.songs.find((candidate) => candidate.id === songId);
    assert.ok(html.includes(song.pageUrl.replace(catalog.site, '')), `${video.title} is missing its ${song.title} relationship.`);
  }
}
for (const [youtubeId, title] of [
  ['lGyQrIVk_YY', 'I Name The Room'],
  ['tqz4v-ICnAA', 'The Hole Still Knows My Name'],
  ['PYlVvwxnkr8', 'Paper Smile'],
  ['aGuXLEIMM1s', 'Back To Empty'],
  ['UYkkIfVS-u0', 'Wild Crazy Place'],
]) {
  const short = catalog.videos.find((video) => video.youtubeId === youtubeId);
  assert.equal(short?.videoType, 'short', `${title} must appear in the Shorts catalog.`);
  const song = catalog.songs.find((item) => item.title.toLowerCase() === title.toLowerCase() && short.songIds.includes(item.id));
  assert.ok(song, `${title} Short must connect to its song page.`);
  assert.ok(read(`dist/songs/${song.slug}/index.html`).includes(short.watchUrl), `${title} song page must link back to the Short.`);
}
for (const [youtubeId, songId] of [
  ['_Hg2jFO-Dgs', 'song:reimagined:1yvbn2f'],
  ['AB9jQTgjerQ', 'song:reimagined:vr0f0k'],
  ['FxkmCRc7jdU', 'song:reimagined:vx8k44'],
  ['rPxDk6b8NNA', 'song:reimagined:juufpu'],
  ['ohHAfq6SMog', 'song:reimagined:p221tf'],
]) {
  const short = catalog.videos.find((video) => video.youtubeId === youtubeId);
  assert.deepEqual(short?.songIds, [songId], `${youtubeId} must link to the verified reimagining.`);
  const song = catalog.songs.find((item) => item.id === songId);
  assert.ok(read(`dist/songs/${song.slug}/index.html`).includes(short.watchUrl), `${song.title} must link back to its Short.`);
}
for (const [youtubeId, songId] of [
  ['6F7LEzvYHO8', 'song:electronic:7vm4c7'],
  ['3TeD5aylkSY', 'song:archive:1xqe7he'],
  ['fxyrrNnGYVE', 'song:archive:2td6he'],
  ['6J_cAqkxIcg', 'song:electronic:x0cg5f'],
]) {
  const video = catalog.videos.find((item) => item.youtubeId === youtubeId);
  assert.deepEqual(video?.songIds, [songId], `${youtubeId} must link to its original recording.`);
}
const stillHereVideo = catalog.videos.find((video) => video.youtubeId === 'KzIDlYp1-yI');
assert.equal(stillHereVideo?.songIds.length, 1, "The new I'm Still Here video must link to one verified recording.");
assert.ok(catalog.songs.find((song) => song.id === stillHereVideo.songIds[0])?.links.some((link) => link.url.endsWith('6a9613aa-0dae-4154-b7db-8aea5a0f244c')));
for (const [youtubeId, title] of [
  ['5Eok3O17lKw', 'You Deserve a Love That Stays'],
  ['35oZGj30avg', 'Break The Frame and Come Through'],
  ['FoBba_zoVJQ', 'Where the Map Runs Thin (v2)'],
  ['AP7pdZQAjIA', 'Pho and Banh Mi'],
]) {
  const video = catalog.videos.find((item) => item.youtubeId === youtubeId);
  const song = catalog.songs.find((item) => item.title === title);
  assert.ok(video?.songIds.includes(song?.id), `${video?.title ?? youtubeId} must link to ${title}.`);
}
for (const [youtubeId, title] of [
  ['3mIoaUnzpn0', 'Head Held High'],
  ['HznYpTO2Xb0', 'I’ll Take This Life Instead'],
  ['KzIDlYp1-yI', "I'm Still Here"],
  ['QwjkX3W9TW0', 'Ghosts of Choices'],
  ['246HZb0UZr4', 'The Misprinted Stamp'],
  ['CrI5fWl8bBI', 'Elevator to a Secret Floor'],
  ['TyJGBTMUr6o', 'Jellyfish Orchestra'],
  ['cySU07bWJxc', 'Uninvited Firework'],
  ['Ho22DHW3p_4', 'Be Weird, Be Wonderful'],
  ['x6ELTD-FRLI', 'Paper Planets'],
  ['u52veeC1bLE', 'Make Some Room'],
  ['2b955JYiYkQ', 'Stay Strange, Stay Kind'],
]) {
  const video = catalog.videos.find((item) => item.youtubeId === youtubeId);
  assert.equal(video?.videoType, 'video', `${title} must appear in the full-length video catalog.`);
  const song = catalog.songs.find((item) => item.title.toLowerCase() === title.toLowerCase() && video.songIds.includes(item.id));
  assert.ok(song, `${title} video must connect to its song page.`);
  assert.ok(read(`dist/songs/${song.slug}/index.html`).includes(video.watchUrl), `${title} song page must link back to the video.`);
}
const ghostsVideo = catalog.videos.find((video) => video.youtubeId === 'QwjkX3W9TW0');
for (const [youtubeId, videoType, songTitle] of [
  ['v2IWqEWqoG8', 'video', 'Kindness Wins'],
  ['RVlmDDxEA00', 'short', 'The World Can Heal Again'],
]) {
  const video = catalog.videos.find((item) => item.youtubeId === youtubeId);
  const song = catalog.songs.find((item) => item.title === songTitle && video?.songIds.includes(item.id));
  assert.equal(video?.videoType, videoType, `${songTitle} has the wrong YouTube tab.`);
  assert.ok(song, `${songTitle} YouTube upload must connect to its song page.`);
  assert.ok(read(`dist/songs/${song.slug}/index.html`).includes(video.watchUrl), `${songTitle} song page must link back to YouTube.`);
}
const ghostsAcoustic = catalog.songs.find((song) => song.title === 'Ghosts of Choices (acoustic)');
assert.ok(ghostsVideo?.relatedSongIds.includes(ghostsAcoustic?.id), 'Ghosts of Choices video must link to its generated acoustic version.');

for (const album of catalog.albums) {
  for (const trackId of album.trackIds) assert.ok(songIds.has(trackId), `${album.title} references a missing track.`);
  const pagePath = new URL(`dist/albums/${album.slug}/index.html`, root);
  assert.ok(existsSync(pagePath), `Missing built album page for ${album.title}.`);
  const html = readFileSync(pagePath, 'utf8');
  assert.ok(html.includes('MusicAlbum'));
  assert.ok(html.includes('BreadcrumbList'));
  assert.ok(existsSync(new URL(`dist/social/albums/${album.slug}.png`, root)), `${album.title} is missing its social image.`);
}

const generatedSongs = catalog.songs.filter((song) => song.kind === 'generated' && song.links.some((link) => link.source === 'suno'));
const sourceSunoSongs = JSON.parse(read('src/data/suno-songs.json'));
assert.equal(generatedSongs.length, sourceSunoSongs.length);
assert.ok(generatedSongs.every((song) => song.createdAt && song.imageUrl && song.embedUrl), 'Every generated Suno song must retain its available public metadata.');
assert.ok(generatedSongs.filter((song) => song.durationSeconds).length >= Math.floor(generatedSongs.length * 0.99), 'The Suno duration metadata recovery rate is unexpectedly low.');
assert.ok(generatedSongs.filter((song) => song.genres?.length).length >= Math.floor(generatedSongs.length * 0.95), 'The Suno style metadata recovery rate is unexpectedly low.');
assert.equal(JSON.parse(read('src/data/suno-covers.json')).length, 70);
assert.equal(catalog.counts.sunoPublished, generatedSongs.length + 70 + 29);
const sourceSunoPlaylists = JSON.parse(read('src/data/suno-playlists.json'));
const sunoAlbums = catalog.suno.albums;
assert.equal(sunoAlbums.length, sourceSunoPlaylists.length);
assert.ok(sourceSunoPlaylists.every((collection) => collection.resourceType === 'album'));
assert.ok(!('playlists' in catalog.suno));
assert.equal(catalog.counts.sunoAlbums, sunoAlbums.length);
assert.equal(sunoAlbums.length, sourceSunoPlaylists.filter((collection) => collection.resourceType === 'album').length);
assert.ok(sunoAlbums.length >= 19, 'The official Suno album catalog unexpectedly lost albums.');
assert.ok(sunoAlbums.every((album) => album.url === `https://suno.com/album/${album.id}` && album.songCount > 0 && album.sourceTracks.length === album.songCount && album.pageUrl && album.imageUrl), 'Every official Suno album must retain its album art and complete track metadata.');
const acceptanceAlbum = sunoAlbums.find((album) => album.id === '29d59401-2f6f-4c51-a53e-8dfa1304d1a6');
assert.equal(acceptanceAlbum?.name, 'Acceptance of the Life Being Lived');
assert.equal(acceptanceAlbum?.songCount, 47);
const libertyAlbum = sunoAlbums.find((album) => album.id === '01d1b567-ab42-4d0f-8036-e8dc9494aa86');
assert.equal(libertyAlbum?.name, 'Manifesto of Love and Liberty');
assert.equal(libertyAlbum?.songCount, 10);
assert.equal(libertyAlbum?.sourceTracks[0]?.title, 'Free Enough');
assert.equal(libertyAlbum?.sourceTracks.at(-1)?.title, 'A Sky Wide Enough');
for (const [id, name, count] of [
  ['4e059c40-1e3b-4379-a5b0-fbeff797df37', 'Make A Better World', 50],
  ['96df8b9d-469e-4b4a-a92d-d96884093350', 'The Lives Never Lived', 23],
  ['d8bdf764-1645-42de-9908-abdf7094dad7', 'Misplaced Temporally', 21],
]) {
  const album = sunoAlbums.find((item) => item.id === id);
  assert.equal(album?.name, name);
  assert.equal(album?.songCount, count);
  assert.ok(album?.description && album.description !== '…', `${name} needs a useful description.`);
}
for (const album of sunoAlbums) {
  const path = `dist/suno/albums/${album.slug}/index.html`;
  assert.ok(existsSync(new URL(path, root)), `Missing Suno album page for ${album.name}.`);
  const html = read(path);
  assert.ok(html.includes(album.imageUrl) && html.includes(`Artwork for ${album.name}`), `${album.name} is missing its album art.`);
  assert.ok(html.includes('srcset='), `${album.name} needs responsive cover art.`);
  for (const trackId of album.trackIds) {
    const song = catalog.songs.find((candidate) => candidate.id === trackId);
    assert.ok(song?.albumLinks.some((membership) => membership.id === album.id && membership.pageUrl === album.pageUrl), `${album.name} is missing a two-way song link for ${trackId}.`);
  }
}
const acousticAlbum = sunoAlbums.find((album) => album.id === '1b7a483c-4a8e-40a0-9d59-b3d5d1b65a71');
assert.equal(acousticAlbum?.songCount, 26, 'The generated acoustic album must contain all 26 songs.');
const acousticAlbumHtml = read(`dist/suno/albums/${acousticAlbum.slug}/index.html`);
for (const versionId of acousticAlbum.trackIds) {
  const version = catalog.songs.find((song) => song.id === versionId);
  const source = catalog.songs.find((song) => song.id === version?.acousticSourceId);
  assert.ok(source, `${version?.title} needs a verified earlier song.`);
  assert.ok(acousticAlbumHtml.includes(source.pageUrl.replace(catalog.site, '')), `${version.title} needs its earlier song linked from the album.`);
  assert.ok(read(`dist/songs/${version.slug}/index.html`).includes(source.pageUrl.replace(catalog.site, '')), `${version.title} needs its earlier song on the song page.`);
  assert.ok(read(`dist/songs/${source.slug}/index.html`).includes(version.pageUrl.replace(catalog.site, '')), `${source.title} needs its acoustic version on the song page.`);
}
const pieceAcoustic = catalog.songs.find((song) => song.links.some((link) => link.url.endsWith('ea20960d-3ae7-4947-9ca7-46c2fb1c21cc')));
const mapAcoustic = catalog.songs.find((song) => song.links.some((link) => link.url.endsWith('1a47c72e-0ff6-4c76-9409-a8a781d3fea0')));
assert.ok(catalog.songs.find((song) => song.id === pieceAcoustic?.acousticSourceId)?.links.some((link) => link.url.endsWith('204cc035-a481-4d21-9963-a8f8e45888d0')));
assert.ok(catalog.songs.find((song) => song.id === mapAcoustic?.acousticSourceId)?.links.some((link) => link.url.endsWith('7e47b964-26a7-4bbd-acbc-c2e56d200fa5')));
assert.ok(catalog.songs.filter((song) => song.albumLinks.length).length > 1000, 'Verified Suno album memberships unexpectedly dropped.');
const songsPage = read('dist/songs/index.html');
assert.equal(catalog.platforms.find((platform) => platform.label === 'YouTube, Alex Merced Music')?.stat, `${catalog.videos.length} cataloged uploads`);
assert.ok(!read('dist/listen/index.html').includes('none of it has been consolidated'), 'The listening page must describe the song pages accurately.');
assert.ok(!read('dist/stories/from-guitar-to-fl-studio/index.html').includes('274-track'), 'The electronic story must not hard-code an old track count.');
const sounaUrl = 'https://www.souna.app/artist/alexmerced';
assert.ok(catalog.platforms.some((platform) => platform.url === sounaUrl && platform.era === 'ai'));
for (const page of ['index', 'listen/index', 'suno/index', 'reimagined/index']) {
  const html = read(`dist/${page}.html`);
  const feature = html.match(/<aside class="souna"[^>]*>[\s\S]*?<\/aside>/)?.[0] ?? '';
  assert.ok(feature.includes(`href="${sounaUrl}"`), `Missing Souna listening button on ${page}`);
  assert.ok(feature.includes(`href="${sounaUrl}/albums"`), `Missing Souna discography on ${page}`);
}
assert.equal(new Set(read('dist/reimagined/index.html').match(/https:\/\/www\.souna\.app\/album\/[a-f0-9-]+/g)).size, 3);
const tiktokUrl = 'https://www.tiktok.com/@alexmercedmusic';
const xUrl = 'https://x.com/alexmercedmusic';
assert.ok(catalog.platforms.some((platform) => platform.label === 'TikTok' && platform.url === tiktokUrl));
assert.ok(read('dist/index.html').includes(tiktokUrl), 'The home page must link to Alex Merced Music on TikTok.');
assert.ok(read('dist/listen/index.html').includes(tiktokUrl), 'The platform directory must link to Alex Merced Music on TikTok.');
assert.ok(catalog.platforms.some((platform) => platform.label === 'X' && platform.url === xUrl));
assert.ok(read('dist/index.html').includes(xUrl), 'The home page must link to Alex Merced Music on X.');
assert.ok(read('dist/listen/index.html').includes(xUrl), 'The platform directory must link to Alex Merced Music on X.');
const homePage = read('dist/index.html');
assert.ok(homePage.includes('id="closing-note-title"') && homePage.includes('your love of music fades'), 'The homepage is missing its closing music statement.');
assert.ok(homePage.includes('href="https://www.youtube.com/watch?v=bKih8QFcEb4"'), 'The closing statement must link to the Side Hustle Hobby music video.');
assert.ok(homePage.indexOf('id="closing-note-title"') > homePage.indexOf('Where to listen'), 'The closing statement must appear at the bottom of the homepage.');
assert.ok(homePage.includes('href="https://www.youtube.com/@alexmercedmusic" aria-label="Follow Alex Merced on YouTube Profile"'), 'The home page must show a YouTube Profile button.');
assert.ok(homePage.includes('href="https://www.instagram.com/alexmercedmusic" aria-label="Follow Alex Merced on Instagram"'), 'The home page must show an Instagram button.');
assert.ok(homePage.includes('platform-mark--youtubeprofile') && homePage.includes('platform-mark--instagram'), 'The new social buttons must include icons.');
for (const release of catalog.distributedReleases) {
  assert.ok(songsPage.includes(release.links.find((link) => link.label === 'Spotify')?.url), `${release.title} is missing its Spotify album link on the songs page.`);
  assert.ok(read('dist/listen/index.html').includes(release.tracks[0].url), `${release.title} is missing its direct Spotify track links.`);
}
assert.ok(!/class="hero-album"[^>]*aria-label=/.test(read('dist/index.html')), 'Hero album links should use visible link text as their accessible name.');
assert.ok(!/<h4>This site<\/h4>/.test(read('dist/index.html')), 'Footer headings should not skip from h2 to h4.');
const sourceYoutubeMetadata = JSON.parse(read('src/data/youtube-metadata.json'));
assert.ok(Object.keys(sourceYoutubeMetadata).length >= catalog.videos.length);
assert.equal(Object.values(sourceYoutubeMetadata).filter((video) => video.channelPosition).length, catalog.videos.length);
assert.ok(Object.values(sourceYoutubeMetadata).filter((video) => video.channelPosition).every((video) => ['short', 'video'].includes(video.videoType)), 'Every public YouTube upload must retain its tab classification.');

for (const path of ['dist/songs/index.html', 'dist/videos/index.html', 'dist/suno/index.html', 'dist/suno-prompting-guide/index.html', 'dist/music-theory/index.html', 'dist/stories/index.html', 'dist/webmcp/index.html', 'dist/feed.xml', 'dist/feed.json', 'dist/song-index.json', 'dist/video-index.json', 'dist/catalog-summary.json', 'dist/catalog.schema.json', 'dist/llms-full.txt']) {
  assert.ok(existsSync(new URL(path, root)), `Missing built discovery surface: ${path}`);
}
const promptingPage = read('dist/suno-prompting-guide/index.html');
assert.ok(promptingPage.includes('TechArticle') && promptingPage.includes('FAQPage'), 'The prompting guide is missing structured data.');
assert.ok(!promptingPage.includes('.pdf'), 'The prompting guide must not publish or link to the source PDF.');
assert.ok(!existsSync(new URL('dist/guides/suno-prompting-field-guide.pdf', root)), 'The source PDF must not be included in the built site.');
for (const section of ['Interactive workbench', 'Genre atlas', 'Keys and chord progressions', 'Time signatures and beat grouping', 'Odd-meter drum maps', 'Melody and vocal writing', 'Arrangement blueprints', 'Prompt, edit or produce?', 'Control boundary', 'Studio production', 'Reimagine an owned recording', 'Choose a reference method for the whole album', 'Build and check a vocal performance', 'Prompt individual sounds', 'Finish a promising song', 'Generation diagnosis', 'Before and after', 'Project-level prompting', 'Instrumentation and voice', 'Rhythm, harmony and form', 'References and hybrid genres', 'Master vocabulary', 'Score each candidate']) {
  assert.ok(promptingPage.includes(section), `The prompting guide is missing the ${section} section.`);
}
assert.ok(promptingPage.includes('not sent to the generative model'), 'The prompting guide must explain the Studio time-signature limitation.');
assert.ok(promptingPage.includes('i-VI-III-VII') && promptingPage.includes('7/8 grouped 2+2+3'), 'The prompting guide is missing practical harmony or meter examples.');
assert.ok(promptingPage.includes('Midwest emo') && promptingPage.includes('Gamelan-inspired') && promptingPage.includes('Pedal steel') && promptingPage.includes('Darbuka'), 'The expanded genre and instrument atlas is incomplete.');
for (const id of ['owned-audio', 'album-consistency', 'vocal-production', 'suno-sounds', 'finishing']) {
  assert.ok(promptingPage.includes(`id="${id}"`), `The prompting guide is missing its ${id} section.`);
}
assert.equal((promptingPage.match(/<button[^>]+data-tab=/g) ?? []).length, 5, 'The prompting workbench must render five interactive tabs.');
for (const marker of ['data-suno-workbench', 'data-output="style"', 'data-output="chords"', 'data-meter-grid', 'data-diagnosis-output']) {
  assert.ok(promptingPage.includes(marker), `The prompting workbench is missing ${marker}.`);
}
const workbenchSource = read('src/components/SunoPromptWorkbench.astro');
const workbenchScript = workbenchSource.match(/<script is:inline>([\s\S]*?)<\/script>/)?.[1];
assert.ok(workbenchScript, 'The prompting workbench client script is missing.');
assert.doesNotThrow(() => new Function(workbenchScript), 'The prompting workbench client script contains invalid JavaScript.');
for (const path of ['src/pages/suno-prompting-guide.astro', 'src/data/suno-prompting-guide.ts', 'src/components/SunoPromptWorkbench.astro']) {
  const source = read(path);
  assert.ok(!source.includes('—'), `${path} contains an em dash.`);
  assert.ok(!/\b(delv(?:e|es|ing)|unlock(?:s|ed|ing)?|tapestry|game-changer|seamless(?:ly)?|revolutioni[sz]e|embark)\b/i.test(source), `${path} contains an AI writing cliche.`);
}
const theoryPage = read('dist/music-theory/index.html');
assert.ok(theoryPage.includes('TechArticle') && theoryPage.includes('FAQPage'), 'The music theory guide is missing structured data.');
for (const section of ['Interactive theory lab', 'Scale atlas', 'Diatonic modes', 'Chord construction', 'Roman numerals and function', 'Progression library', 'Beyond diatonic harmony', 'Scale and progression tendencies', 'Melody and chord-scale connection', 'From theory to sound']) {
  assert.ok(theoryPage.includes(section), `The music theory guide is missing the ${section} section.`);
}
assert.equal((theoryPage.match(/<button[^>]+data-theory-tab=/g) ?? []).length, 5, 'The theory workbench must render five interactive tabs.');
for (const marker of ['data-theory-workbench', 'data-scale-notes', 'data-chord-notes', 'data-progression-chords', 'data-palette-title', 'Circle of fifths', 'Progression player and downloads', 'data-audio-action="wav"', 'data-audio-action="midi"']) assert.ok(theoryPage.includes(marker), `The theory workbench is missing ${marker}.`);
const theoryWorkbenchSource = read('src/components/MusicTheoryWorkbench.astro');
const theoryWorkbenchScript = theoryWorkbenchSource.match(/<script is:inline[^>]*>([\s\S]*?)<\/script>/)?.[1];
assert.ok(theoryWorkbenchScript, 'The theory workbench client script is missing.');
assert.doesNotThrow(() => new Function(theoryWorkbenchScript), 'The theory workbench client script contains invalid JavaScript.');
for (const path of ['src/pages/music-theory/index.astro', 'src/data/music-theory-guide.ts', 'src/components/MusicTheoryWorkbench.astro']) {
  const source = read(path);
  assert.ok(!source.includes('—'), `${path} contains an em dash.`);
  assert.ok(!/\b(delv(?:e|es|ing)|unlock(?:s|ed|ing)?|tapestry|game-changer|seamless(?:ly)?|revolutioni[sz]e|embark)\b/i.test(source), `${path} contains an AI writing cliche.`);
}
const theoryAudio = await import(new URL('../public/scripts/theory-audio.js', import.meta.url));
assert.ok(existsSync(new URL('dist/scripts/theory-audio.js', root)), 'The browser audio module is missing from the built site.');
const audioPlan = theoryAudio.makeProgressionPlan({ tonicMidi: 62, specs: [[0, ''], [7, ''], [9, 'm'], [5, '']], voicing: 'voice-led' });
assert.equal(audioPlan.length, 4);
assert.ok(audioPlan.every((chord) => chord.length === 3 && chord.every((note) => Number.isInteger(note) && note >= 0 && note <= 127)));
const wavFixture = theoryAudio.encodeWavFromChannels([new Float32Array(4410), new Float32Array(4410)], 44100);
assert.equal(new TextDecoder().decode(wavFixture.slice(0, 4)), 'RIFF');
assert.equal(new TextDecoder().decode(wavFixture.slice(8, 12)), 'WAVE');
assert.equal(wavFixture.length, 44 + (4410 * 2 * 2));
const midiFixture = theoryAudio.encodeMidi({ plan: audioPlan, bpm: 100, beatsPerChord: 4, repeats: 2, instrument: 'keys' });
assert.equal(new TextDecoder().decode(midiFixture.slice(0, 4)), 'MThd');
assert.equal(new TextDecoder().decode(midiFixture.slice(14, 18)), 'MTrk');
const explorer = read('dist/songs/index.html');
assert.equal((explorer.match(/<article class="song-card/g) ?? []).length, 48, 'The initial song explorer payload must stay paginated.');
const songIndex = JSON.parse(read('dist/song-index.json'));
assert.equal(songIndex.count, catalog.songs.length);
for (const pageUrl of songPages) assert.ok(songIndex.songs.some((song) => song.pageUrl === pageUrl.replace(catalog.site, '')), `${pageUrl} is missing from the lightweight song index.`);
const videoIndex = JSON.parse(read('dist/video-index.json'));
assert.equal(videoIndex.count, catalog.videos.length);
assert.equal(videoIndex.shortsCount, catalog.counts.shorts);
assert.equal(videoIndex.videosCount, catalog.counts.longFormVideos);
for (const video of catalog.videos) assert.ok(videoIndex.videos.some((item) => item.id === video.id && item.pageUrl === video.pageUrl.replace(catalog.site, '') && item.videoType === video.videoType), `${video.title} is missing from the lightweight video index.`);
const videosPage = read('dist/videos/index.html');
assert.ok(videosPage.indexOf('id="shorts-section"') < videosPage.indexOf('id="videos-section"'), 'The Videos page must list Shorts before full videos.');
assert.match(read('dist/feed.xml'), /<rss version="2\.0"/);
assert.equal(JSON.parse(read('dist/feed.json')).version, 'https://jsonfeed.org/version/1.1');
const sunoPage = read('dist/suno/index.html');
const featuredAlbumUrls = [
  'https://suno.com/album/51dc8194-9cc8-4d07-8923-ebdaf9bed812',
  'https://suno.com/album/8ed01f70-e1ff-4cd8-aeb8-44f0f8e99fd4',
  'https://suno.com/album/4f3cf988-b2a8-4e04-b0f7-27fc6e99eb0c',
];
const homepage = read('dist/index.html');
const heroStart = homepage.indexOf('<section class="section hero"');
const heroEnd = homepage.indexOf('</section>', heroStart);
const heroHtml = homepage.slice(heroStart, heroEnd);
assert.ok(heroHtml.includes('class="hero-albums"'), 'The homepage hero is missing the featured album-cover grid.');
assert.ok(heroHtml.indexOf('class="hero-albums"') > heroHtml.indexOf('<h1'), 'The featured album covers must appear after the homepage headline.');
assert.ok(heroHtml.indexOf('class="hero-albums"') < heroHtml.indexOf('href="/reimagined/"'), 'The featured album covers must appear before the homepage CTA buttons.');
for (const album of catalog.suno.featuredReimaginingAlbums) {
  assert.ok(heroHtml.includes(album.url), `The homepage hero is missing ${album.title}.`);
  // Covers are re-encoded at build time as responsive WebP named after the Suno image.
  const coverName = album.imageUrl.split('/').pop().replace(/\.\w+$/, '');
  assert.ok(heroHtml.includes(album.imageUrl) || new RegExp(`/_astro/${coverName}_[^"]+\\.webp`).test(heroHtml), `The homepage hero is missing the cover for ${album.title}.`);
}
for (const path of ['dist/index.html', 'dist/acoustic/index.html', 'dist/electronic/index.html', 'dist/reimagined/index.html', 'dist/suno/index.html', 'dist/listen/index.html', 'dist/about/index.html', 'dist/stories/originals-and-reimaginings/index.html', 'dist/stories/revisiting-songs-with-suno/index.html', 'dist/llms.txt', 'dist/llms-full.txt']) {
  const html = read(path);
  for (const url of featuredAlbumUrls) assert.ok(html.includes(url), `${path} is missing featured reimagining album ${url}.`);
}
for (const album of sunoAlbums) {
  assert.ok(sunoPage.includes(album.url), `${album.name} is missing from the Suno page.`);
  assert.ok(sunoPage.includes(album.imageUrl) && sunoPage.includes(`Artwork for ${album.name}`), `${album.name} is missing artwork from the Suno album listing.`);
}
assert.ok(!existsSync(new URL('dist/suno/playlists/', root)), 'Retired playlist pages must not be built.');

const sitemap = read('dist/sitemap-0.xml');
for (const pageUrl of songPages) assert.ok(sitemap.includes(`<loc>${pageUrl}</loc>`), `${pageUrl} is missing from the sitemap.`);
for (const album of catalog.albums) assert.ok(sitemap.includes(`<loc>${album.pageUrl}</loc>`));
for (const album of sunoAlbums) assert.ok(sitemap.includes(`<loc>${album.pageUrl}</loc>`));
// P4.9: video pages canonicalize to their song page or are noindexed, so they stay out of the sitemap.
for (const video of catalog.videos) {
  assert.ok(!sitemap.includes(`<loc>${video.pageUrl}</loc>`), `${video.title} should not be in the sitemap.`);
  const html = read(`dist/videos/${video.youtubeId.toLowerCase()}/index.html`);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
  const noindex = /<meta name="robots" content="noindex, follow">/.test(html);
  assert.ok(noindex || (canonical && songPages.has(canonical)), `${video.title} must canonicalize to a song page or be noindex.`);
}
assert.ok(sitemap.includes('<loc>https://alexmercedmusic.com/suno-prompting-guide/</loc>'));
assert.ok(sitemap.includes('<loc>https://alexmercedmusic.com/ethics-of-ai-music/</loc>'), 'The ethics essay is missing from the sitemap.');
assert.ok(read('dist/index.html').includes('href="/ethics-of-ai-music/"'), 'The ethics essay is missing from the navigation.');
assert.ok(!read('src/pages/ethics-of-ai-music.astro').includes('\u2014'), 'The ethics essay must not use em dashes.');
assert.ok(sitemap.includes('<loc>https://alexmercedmusic.com/answering-ai-music-critics/</loc>'), 'The AI music critics essay is missing from the sitemap.');
assert.ok(read('dist/index.html').includes('href="/answering-ai-music-critics/"'), 'The AI music critics essay is missing from the navigation.');
assert.ok(!read('src/pages/answering-ai-music-critics.astro').includes('\u2014'), 'The AI music critics essay must not use em dashes.');
const aiPerspectiveUrl = 'https://amdatalakehouse.substack.com/p/when-hard-becomes-easy-ai-art-and';
for (const path of ['dist/suno/index.html', 'dist/stories/index.html', 'dist/stories/revisiting-songs-with-suno/index.html', 'dist/about/index.html', 'dist/ethics-of-ai-music/index.html', 'dist/llms.txt', 'dist/llms-full.txt']) {
  assert.ok(read(path).includes(aiPerspectiveUrl), `${path} is missing Alex's AI and music perspective article.`);
}

for (const [slug, marker, actions] of [
  ['melody-sample-maker', 'data-melody-maker', ['start', 'play', 'stop', 'wav', 'midi', 'save', 'load', 'remove', 'backup']],
  ['drum-sample-maker', 'data-drum-maker', ['start', 'play', 'stop', 'wav', 'save', 'load', 'remove', 'backup']],
  ['chord-progression-maker', 'data-chord-maker', ['start', 'play', 'stop', 'randomize', 'wav', 'mp3', 'midi', 'save', 'load', 'remove', 'backup']],
]) {
  const html = read(`dist/${slug}/index.html`);
  assert.ok(html.includes('TechArticle') && html.includes('FAQPage') && html.includes('BreadcrumbList') && html.includes('WebApplication'), `/${slug}/ is missing structured data.`);
  assert.ok(html.includes(marker) && html.includes('class="breadcrumbs'), `/${slug}/ is missing its tool or breadcrumbs.`);
  for (const action of actions) assert.ok(html.includes(`-action="${action}"`), `/${slug}/ is missing its ${action} control.`);
  // A second Play button sits beside the piano roll or step grid, so the page needs two.
  assert.ok((html.match(/-action="play"/g) ?? []).length >= 2, `/${slug}/ needs a Play button next to its editor.`);
  assert.ok(!/https?:\/\/[^"' ]*tone/i.test(html), `/${slug}/ must not load Tone.js from a CDN.`);
  assert.ok(homepage.includes(`href="/${slug}/"`), `/${slug}/ is missing from the navigation.`);
  assert.ok(sitemap.includes(`<loc>https://alexmercedmusic.com/${slug}/</loc>`), `/${slug}/ is missing from the sitemap.`);
  assert.ok(read('dist/llms.txt').includes(`/${slug}/`) && read('dist/llms-full.txt').includes(`/${slug}/`), `/${slug}/ is missing from llms.txt.`);
}
assert.equal((read('dist/drum-sample-maker/index.html').match(/<button[^>]+class="step/g) ?? []).length, 448, 'The drum sequencer must render 7 rows of 64 steps.');
assert.ok(/data-drum-bars[^>]*>(?:<option[^>]*>[^<]*<\/option>){4}<\/select>/.test(read('dist/drum-sample-maker/index.html')), 'The drum sequencer needs a 1 to 4 bar length control.');
assert.ok(read('public/scripts/sample-audio.js').includes("clockSource = 'timeout'"), 'sample-audio.js must fall back to the timeout clock when a CSP blocks Tone worker clock.');
for (const [slug, marker] of [
  ['bass-arp-maker', 'data-bass-arp-maker'],
  ['seed-studio', 'data-seed-studio'],
  ['meter-click-maker', 'data-meter-maker'],
  ['song-structure-planner', 'data-structure-planner'],
  ['ear-trainer', 'data-ear-trainer'],
  ['voicing-finder', 'data-voicing-finder'],
  ['bpm-delay-calc', 'data-bpm-calc'],
  ['loop-analyzer', 'data-loop-analyzer'],
  ['lyric-workbench', 'data-lyric-workbench'],
  ['chiptune-maker', 'data-chiptune-maker'],
  ['harmony-generator', 'data-harmony-generator'],
  ['freq-trainer', 'data-freq-trainer'],
  ['modulation-map', 'data-modulation-map'],
  ['groovebox', 'data-groovebox'],
]) {
  const html = read(`dist/${slug}/index.html`);
  assert.ok(html.includes('TechArticle') && html.includes('FAQPage') && html.includes('BreadcrumbList') && html.includes('WebApplication'), `/${slug}/ is missing structured data.`);
  assert.ok(html.includes(marker) && html.includes('class="breadcrumbs'), `/${slug}/ is missing its tool or breadcrumbs.`);
  assert.ok(homepage.includes(`href="/${slug}/"`), `/${slug}/ is missing from the navigation.`);
  assert.ok(sitemap.includes(`<loc>https://alexmercedmusic.com/${slug}/</loc>`), `/${slug}/ is missing from the sitemap.`);
  assert.ok(read('dist/llms.txt').includes(`/${slug}/`) && read('dist/llms-full.txt').includes(`/${slug}/`), `/${slug}/ is missing from llms.txt.`);
}
assert.ok(read('dist/tools/index.html').includes('Browser Music Tools') && sitemap.includes('<loc>https://alexmercedmusic.com/tools/</loc>'), '/tools/ hub page is missing.');
for (const path of ['src/pages/tools/index.astro', 'src/pages/groovebox/index.astro', 'src/pages/melody-sample-maker/index.astro', 'src/pages/drum-sample-maker/index.astro', 'src/pages/chord-progression-maker/index.astro', 'src/pages/bass-arp-maker/index.astro', 'src/pages/seed-studio/index.astro', 'src/pages/meter-click-maker/index.astro', 'src/pages/song-structure-planner/index.astro', 'src/pages/ear-trainer/index.astro', 'src/pages/voicing-finder/index.astro', 'src/pages/bpm-delay-calc/index.astro', 'src/pages/loop-analyzer/index.astro', 'src/pages/lyric-workbench/index.astro', 'src/pages/chiptune-maker/index.astro', 'src/pages/harmony-generator/index.astro', 'src/pages/freq-trainer/index.astro', 'src/pages/modulation-map/index.astro', 'src/components/Groovebox.astro', 'src/components/MelodySampleMaker.astro', 'src/components/DrumSampleMaker.astro', 'src/components/ChordProgressionMaker.astro', 'src/components/BassArpMaker.astro', 'src/components/SeedStudio.astro', 'src/components/MeterClickMaker.astro', 'src/components/SongStructurePlanner.astro', 'src/components/EarTrainer.astro', 'src/components/VoicingFinder.astro', 'src/components/BpmDelayCalc.astro', 'src/components/LoopAnalyzer.astro', 'src/components/LyricWorkbench.astro', 'src/components/ChiptuneMaker.astro', 'src/components/HarmonyGenerator.astro', 'src/components/FreqTrainer.astro', 'src/components/ModulationMap.astro', 'src/data/sample-makers.ts', 'public/scripts/sample-audio.js', 'public/scripts/chord-audio.js', 'public/scripts/groovebox-audio.js', 'public/scripts/fx-audio.js', 'public/scripts/midi-input.js', 'public/scripts/webmcp-helper.js']) {
  const source = read(path);
  assert.ok(!source.includes('—'), `${path} contains an em dash.`);
  assert.ok(!/\b(delv(?:e|es|ing)|unlock(?:s|ed|ing)?|tapestry|game-changer|seamless(?:ly)?|revolutioni[sz]e|embark)\b/i.test(source), `${path} contains an AI writing cliche.`);
  if (path.startsWith('src/components/')) {
    const clientScript = source.match(/<script is:inline[^>]*>([\s\S]*?)<\/script>/)?.[1];
    assert.ok(clientScript, `${path} is missing its client script.`);
    assert.doesNotThrow(() => new Function(clientScript), `${path} contains invalid JavaScript.`);
  }
}
for (const [componentPath, toolNames] of [
  ['src/components/MelodySampleMaker.astro', ['melody_maker_get_state', 'melody_maker_set_composition', 'melody_maker_control']],
  ['src/components/DrumSampleMaker.astro', ['drum_maker_get_state', 'drum_maker_set_pattern', 'drum_maker_control']],
  ['src/components/ChordProgressionMaker.astro', ['chord_maker_get_state', 'chord_maker_set_progression', 'chord_maker_generate_random', 'chord_maker_control']],
  ['src/components/MusicTheoryWorkbench.astro', ['theory_workbench_set_view', 'theory_workbench_audio']],
  ['src/components/SunoPromptWorkbench.astro', ['suno_workbench_set_view']],
  ['src/components/BassArpMaker.astro', ['bass_arp_get_state', 'bass_arp_configure']],
  ['src/components/SeedStudio.astro', ['seed_studio_control']],
  ['src/components/MeterClickMaker.astro', ['meter_maker_configure']],
  ['src/components/SongStructurePlanner.astro', ['structure_planner_get_plan', 'structure_planner_set_plan']],
  ['src/components/EarTrainer.astro', ['ear_trainer_control']],
  ['src/components/VoicingFinder.astro', ['voicing_finder_identify']],
  ['src/components/BpmDelayCalc.astro', ['bpm_calc_compute']],
  ['src/components/LoopAnalyzer.astro', ['loop_analyzer_get_analysis']],
  ['src/components/LyricWorkbench.astro', ['lyric_workbench_analyze']],
  ['src/components/ChiptuneMaker.astro', ['chiptune_maker_control']],
  ['src/components/HarmonyGenerator.astro', ['harmony_generator_build']],
  ['src/components/FreqTrainer.astro', ['freq_trainer_control']],
  ['src/components/ModulationMap.astro', ['modulation_map_explore']],
  ['src/components/Groovebox.astro', ['groovebox_get_state', 'groovebox_randomize', 'groovebox_mutate', 'groovebox_set_custom_groove', 'groovebox_control']],
]) {
  const componentSource = read(componentPath);
  for (const toolName of toolNames) assert.ok(componentSource.includes(`'${toolName}'`), `${componentPath} is missing WebMCP tool ${toolName}.`);
}
for (const path of ['dist/manifest.webmanifest', 'dist/sw.js', 'dist/scripts/sample-audio.js', 'dist/scripts/chord-audio.js', 'dist/scripts/groovebox-audio.js', 'dist/scripts/fx-audio.js', 'dist/scripts/midi-input.js', 'dist/scripts/webmcp-helper.js', 'dist/scripts/vendor/tone-15.1.22.js', 'dist/scripts/vendor/tone-15.1.22.LICENSE.txt', 'dist/scripts/vendor/lamejs-1.2.7.js', 'dist/scripts/vendor/lamejs-1.2.7.LICENSE.txt']) assert.ok(existsSync(new URL(path, root)), `Missing ${path}.`);
const grooveAudio = await import(new URL('../public/scripts/groovebox-audio.js', import.meta.url));
assert.equal(typeof grooveAudio.generateRandomProgression, 'function', 'groovebox-audio.js must re-export generateRandomProgression.');
const sampleGroove = grooveAudio.generateRandomGroove({ key: 'D', mode: 'dorian', genre: 'synthwave', rng: () => 0.4 });
assert.equal(sampleGroove.chords.length, 4);
assert.ok(sampleGroove.bass.length > 0 && sampleGroove.lead.length > 0, 'Random groove must generate bass and lead notes.');
const uniqueProgSet = new Set();
const uniqueDrumSet = new Set();
const uniqueBassSet = new Set();
const uniqueLeadSet = new Set();
for (let i = 0; i < 20; i += 1) {
  let seed = (i + 1) * 2654435761;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const g = grooveAudio.generateRandomGroove({ key: 'C', mode: 'minor', genre: 'house', rng });
  uniqueProgSet.add(g.chords.map((c) => `${c.root}:${c.type}`).join(','));
  uniqueDrumSet.add(JSON.stringify(g.drums));
  uniqueBassSet.add(JSON.stringify(g.bass));
  uniqueLeadSet.add(JSON.stringify(g.lead));
}
assert.ok(uniqueProgSet.size >= 12, `Expected rich chord progression variety, got ${uniqueProgSet.size}/20.`);
assert.ok(uniqueDrumSet.size >= 10, `Expected rich drum pattern variety, got ${uniqueDrumSet.size}/20.`);
assert.ok(uniqueBassSet.size >= 12, `Expected rich bassline variety, got ${uniqueBassSet.size}/20.`);
assert.ok(uniqueLeadSet.size >= 12, `Expected rich lead variety, got ${uniqueLeadSet.size}/20.`);
assert.equal(Object.keys(grooveAudio.DRUM_KITS).length, 6, 'Groovebox must define 6 drum kits.');
const lockedGroove = grooveAudio.generateRandomGroove({ key: 'D', mode: 'dorian', genre: 'synthwave', existingGroove: sampleGroove, locks: { chords: true, drums: true } });
assert.deepEqual(lockedGroove.chords, sampleGroove.chords, 'Track lock must preserve chords during randomization.');
const mutated = grooveAudio.mutateGroove(sampleGroove, { drumKit: '808', drumsDensity: 'new_fill', transposeLead: 12, humanize: true, variation: 'b_section' }, () => 0.5);
assert.equal(mutated.drumKit, '808');
assert.equal(grooveAudio.sunoSeedRepeats(120), 4);
const hashRoundTrip = grooveAudio.decodeGrooveHash(grooveAudio.encodeGrooveHash(sampleGroove));
assert.deepEqual(hashRoundTrip?.chords, sampleGroove.chords, 'Shareable URL hash must round-trip groove chords.');
const patB = grooveAudio.buildPatternBVariation(sampleGroove, () => 0.45);
assert.equal(patB.drums.hat[62], 3, 'Pattern B variation should include a 2x ratchet drum step.');
const arrMidi = grooveAudio.encodeArrangementMidi({ patternA: sampleGroove, patternB: patB, chain: ['A', 'B'], repeats: 1 });
assert.ok(arrMidi instanceof Uint8Array && arrMidi[9] === 1 && arrMidi[11] >= 4, 'Arrangement MIDI must be Format-1 multi-track.');
const parsedLead = grooveAudio.parseMidiToGrooveTrack(arrMidi, 'lead');
assert.ok(parsedLead.notes.length > 0, 'MIDI parser must import melodic notes from exported Groovebox MIDI.');
const parsedDrums = grooveAudio.parseMidiToGrooveTrack(arrMidi, 'drums');
assert.ok(parsedDrums.importedCount > 0, 'MIDI parser must import GM drum hits from exported Groovebox MIDI.');
const reharm = grooveAudio.reharmonizeToChords(sampleGroove);
assert.equal(reharm.bass.length, sampleGroove.bass.length, 'Reharmonize must preserve bass note count.');
const sunoPrompt = grooveAudio.buildSunoPromptFromGroove(sampleGroove, { sidechain: 0.4, grit: 0.3 });
assert.ok(sunoPrompt.includes(`${sampleGroove.bpm} BPM`), 'Suno prompt generator must include BPM.');
const seeded1 = grooveAudio.generateRandomGroove({ key: 'F', mode: 'dorian', genre: 'funk', seed: 'GB-TEST', energy: 0.75, spice: 'spicy', drumMode: 'euclidean', kickLocked: true, hybrid: true });
const seeded2 = grooveAudio.generateRandomGroove({ key: 'F', mode: 'dorian', genre: 'funk', seed: 'GB-TEST', energy: 0.75, spice: 'spicy', drumMode: 'euclidean', kickLocked: true, hybrid: true });
assert.deepEqual(seeded1.chords, seeded2.chords, 'Deterministic seed must reproduce identical chords.');
assert.deepEqual(seeded1.drums, seeded2.drums, 'Deterministic seed must reproduce identical Euclidean drums.');
assert.ok(seeded1.hybridNote.includes('drums +'), 'Hybrid mashup must report component genres.');
const evolved = grooveAudio.evolveGroove(seeded1, 0.2, () => 0.4);
assert.equal(evolved.chords.length, 4, 'Evolve must preserve 4-bar structure.');
const pack4 = grooveAudio.generateGroovePack({ key: 'A', mode: 'minor', genre: 'house', mood: 'dreamy' }, 4);
assert.equal(pack4.length, 4, 'Roll 4 ideas pack must return 4 candidate grooves.');
const surprise = grooveAudio.generateSurpriseGroove(() => 0.42);
assert.ok(surprise.patternA.chords.length === 4 && surprise.patternB.chords.length === 4 && surprise.autoMix?.fx, 'Surprise groove must build Pattern A, Pattern B and autoMix.');
const flippedVibe = grooveAudio.flipVibeKeepChords(sampleGroove, () => 0.5);
assert.deepEqual(flippedVibe.groove.chords, sampleGroove.chords, 'Flip vibe must preserve chords.');
const flippedHarm = grooveAudio.flipHarmonyKeepBeat(sampleGroove, () => 0.5);
assert.deepEqual(flippedHarm.groove.drums, sampleGroove.drums, 'Flip harmony must preserve drum beat.');
const drop = grooveAudio.buildBreakdownAndDrop(sampleGroove, () => 0.5);
assert.equal(drop.patternA.drums.kick[0], 0, 'Breakdown Pattern A should drop kicks in Bar 1.');
assert.equal(drop.patternB.drums.hat[62], 3, 'Drop Pattern B should include ratchet accent.');
const grooveMidi = grooveAudio.encodeGrooveMidi({ groove: sampleGroove, repeats: 1 });
assert.ok(grooveMidi instanceof Uint8Array && grooveMidi[9] === 1 && grooveMidi[11] >= 4, 'Groovebox MIDI must be Format-1 multi-track.');
const fxAudio = await import(new URL('../public/scripts/fx-audio.js', import.meta.url));
const multiMidi = fxAudio.encodeMultiTrackMidi({ bpm: 110, beatsPerBar: 4, tracks: [{ name: 'Drums', channel: 9, notes: [{ pitch: 36, start: 0, duration: 120, velocity: 0.9 }] }, { name: 'Chords', channel: 0, program: 4, notes: [{ pitch: 60, start: 0, duration: 1920, velocity: 0.7 }] }] });
assert.ok(multiMidi instanceof Uint8Array && multiMidi[9] === 1 && multiMidi[11] === 3, 'Format-1 multi-track MIDI must have format=1 and 3 tracks.');
assert.ok(read('public/scripts/vendor/tone-15.1.22.LICENSE.txt').includes('MIT License'), 'The vendored Tone.js license is missing.');
assert.ok(read('public/scripts/vendor/lamejs-1.2.7.LICENSE.txt').includes('LGPL') || read('public/scripts/vendor/lamejs-1.2.7.LICENSE.txt').includes('GNU') || read('public/scripts/vendor/lamejs-1.2.7.LICENSE.txt').length > 40, 'The vendored lamejs license is missing.');
const chordAudio = await import(new URL('../public/scripts/chord-audio.js', import.meta.url));
const random4 = chordAudio.generateRandomProgression({ key: 'D', mode: 'dorian', length: 4, flavor: 'mixed', rng: () => 0.3 });
assert.equal(random4.length, 4);
const random8 = chordAudio.generateRandomProgression({ key: 'A', mode: 'minor', length: 8, flavor: 'sevenths', rng: () => 0.6 });
assert.equal(random8.length, 8);
const chordPlan = chordAudio.buildVoicedProgression({ chords: random4, voicing: 'voice-led', register: 0, includeBass: true });
assert.equal(chordPlan.length, 4);
assert.ok(chordPlan.every((notes) => notes.length >= 4));
const chordMidi = chordAudio.encodeChordMidi({ plan: chordPlan, bpm: 100, beatsPerChord: 4, repeats: 1 });
const testTone = new Float32Array(4410);
for (let i = 0; i < testTone.length; i += 1) testTone[i] = Math.sin((2 * Math.PI * 440 * i) / 44100) * 0.4;
const encodedMp3 = await chordAudio.encodeMp3FromChannels([testTone, testTone], 44100, 192);
assert.ok(encodedMp3 instanceof Uint8Array && encodedMp3.length > 500, 'MP3 encoding must produce valid output.');
const sampleAudio = await import(new URL('../public/scripts/sample-audio.js', import.meta.url));
assert.equal(sampleAudio.loopSeconds({ bpm: 120, bars: 4, repeats: 10 }), 80);
assert.equal(sampleAudio.frameCount(sampleAudio.loopSeconds({ bpm: 97, bars: 4, repeats: 3 })), Math.round((48 * 60 / 97) * 44100));
const wrapped = sampleAudio.shapeTail([Float32Array.from([1, 1, 1, 1, 0.5, 0.25])], 4, 'wrap')[0];
assert.deepEqual([...wrapped], [1.5, 1.25, 1, 1]);
assert.equal(sampleAudio.shapeTail([new Float32Array(6)], 4, 'cut')[0].length, 4);
assert.equal(sampleAudio.measureLevels([Float32Array.from([0.5, -0.5])]).rms, 0.5);
const midiNotes = Array.from({ length: 300 }, (_, index) => ({ pitch: 48 + (index % 24), start: index * 240, duration: 200 + (index % 3) * 280, velocity: 0.5 + (index % 5) / 10 }));
const sampleMidi = sampleAudio.encodeMidi({ notes: midiNotes, bpm: 93, beatsPerBar: 3 });
const parsedMidi = sampleAudio.parseMidi(sampleMidi);
assert.equal(parsedMidi.format, 0);
assert.equal(parsedMidi.ppq, 480);
assert.equal(parsedMidi.timeSignature, '3/4');
assert.ok(Math.abs(parsedMidi.bpm - 93) < 0.01);
assert.equal(parsedMidi.notes.length, midiNotes.length);
assert.deepEqual(parsedMidi.notes.map(({ pitch, start, duration }) => [pitch, start, duration]), midiNotes.map(({ pitch, start, duration }) => [pitch, start, duration]).sort((a, b) => a[1] - b[1] || a[0] - b[0]));
const parsedChordMidi = sampleAudio.parseMidi(chordMidi);
assert.equal(parsedChordMidi.format, 0);
assert.equal(parsedChordMidi.ppq, 480);
assert.ok(Math.abs(parsedChordMidi.bpm - 100) < 0.01);
assert.ok(parsedChordMidi.notes.length >= 16);

const webMcpSource = read('src/components/WebMCP.astro');
const script = webMcpSource.match(/<script is:inline>([\s\S]*)<\/script>/)?.[1];
assert.ok(script, 'Could not locate the WebMCP client script.');
const registered = [];
const context = {
  registerTool: async (tool, options) => {
    registered.push({ tool, options });
  },
};
const windowMock = {
  addEventListener() {},
  setInterval,
  clearInterval,
};
runInNewContext(script, {
  document: { modelContext: context },
  navigator: {},
  window: windowMock,
  fetch: async () => ({ ok: true, json: async () => catalog }),
  AbortController,
  DOMException,
  Error,
  console,
  Promise,
  Map,
  Set,
  Number,
  String,
  JSON,
  Math,
  Date,
});
await new Promise((resolve) => setTimeout(resolve, 0));

const expectedTools = ['music_overview', 'get_song', 'search_songs', 'list_songs', 'get_recent_songs', 'list_videos', 'get_video', 'compare_versions', 'list_suno_albums', 'get_suno_album', 'get_catalog_updates_since', 'get_suno_prompting_guide', 'get_suno_prompting_section', 'search_suno_prompting_guide', 'compose_suno_prompt', 'transpose_chord_progression', 'design_meter_prompt', 'diagnose_suno_result', 'build_arrangement_blueprint', 'create_album_style_bible', 'get_music_theory_guide', 'get_music_theory_section', 'build_scale', 'build_chord', 'translate_roman_progression', 'suggest_theory_palette', 'list_reimaginings', 'list_albums', 'where_to_listen', 'get_ai_music_perspective', 'get_sample_maker_tools', 'generate_chord_progression', 'build_chord_progression', 'navigate_catalog'];
assert.deepEqual(registered.map(({ tool }) => tool.name), expectedTools);
for (const { tool, options } of registered) {
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.equal(tool.annotations.consequentialHint, false);
  assert.ok(options.signal instanceof AbortSignal);
}

const getTool = (name) => registered.find(({ tool }) => tool.name === name).tool;
const overview = JSON.parse(await getTool('music_overview').execute({}));
assert.equal(overview.counts.songs, catalog.songs.length);
const solemn = catalog.songs.find((song) => song.title === 'Solemn Thoughts' && song.kind === 'reimagined');
const exact = JSON.parse(await getTool('get_song').execute({ id: solemn.id }));
assert.equal(exact.song.originalPageUrl, `${catalog.site}/songs/eadd9-improv/`);
const search = JSON.parse(await getTool('search_songs').execute({ query: 'thoughts', limit: 2 }));
assert.ok(search.totalResults >= 2);
assert.ok(search.items.length <= 2);
const generated = JSON.parse(await getTool('list_songs').execute({ kind: 'generated', limit: 5 }));
assert.equal(generated.totalResults, catalog.counts.generated);
assert.equal(generated.items.length, 5);
const recent = JSON.parse(await getTool('get_recent_songs').execute({ limit: 5 }));
assert.equal(recent.items.length, 5);
assert.ok(recent.items.every((song) => song.createdAt));
const listedVideos = JSON.parse(await getTool('list_videos').execute({ connection: 'linked', limit: 5 }));
assert.ok(listedVideos.totalResults >= 140 && listedVideos.items.length === 5);
assert.ok(listedVideos.items.every((video) => video.relatedSongIds.length));
const listedShorts = JSON.parse(await getTool('list_videos').execute({ videoType: 'short', limit: 100 }));
assert.equal(listedShorts.totalResults, catalog.counts.shorts);
assert.ok(listedShorts.items.every((video) => video.videoType === 'short'));
const exactVideo = JSON.parse(await getTool('get_video').execute({ youtubeId: '6CjtRMTSjTw' }));
assert.equal(exactVideo.video.youtubeId, '6CjtRMTSjTw');
assert.ok(exactVideo.songs.some((song) => song.title === 'Solemn Thoughts'));
assert.ok(exactVideo.otherVersions.some((song) => song.title === 'Eadd9 Improv'));
const comparison = JSON.parse(await getTool('compare_versions').execute({ id: solemn.id }));
assert.equal(comparison.original.id, solemn.originalTrackId);
assert.ok(comparison.reimagined.some((song) => song.id === solemn.id));
const reimaginingList = JSON.parse(await getTool('list_reimaginings').execute({}));
assert.equal(reimaginingList.pairs.length, 30);
assert.deepEqual(reimaginingList.primaryAlbums.map((album) => album.url), featuredAlbumUrls);
const albumResult = JSON.parse(await getTool('list_suno_albums').execute({}));
assert.equal(albumResult.count, sunoAlbums.length);
const canonicalSunoAlbum = sunoAlbums.find((album) => album.id === '51dc8194-9cc8-4d07-8923-ebdaf9bed812');
assert.ok(canonicalSunoAlbum && canonicalSunoAlbum.songCount === 30);
const canonicalSunoAlbumTwo = sunoAlbums.find((album) => album.id === '8ed01f70-e1ff-4cd8-aeb8-44f0f8e99fd4');
assert.ok(canonicalSunoAlbumTwo && canonicalSunoAlbumTwo.songCount === 24);
const canonicalElectronicAlbum = sunoAlbums.find((album) => album.id === '4f3cf988-b2a8-4e04-b0f7-27fc6e99eb0c');
assert.ok(canonicalElectronicAlbum && canonicalElectronicAlbum.songCount === 33 && canonicalElectronicAlbum.imageUrl);
assert.deepEqual(catalog.suno.featuredReimaginingAlbums.map((album) => album.url), [canonicalSunoAlbum.url, canonicalSunoAlbumTwo.url, canonicalElectronicAlbum.url]);
const sunoAlbum = JSON.parse(await getTool('get_suno_album').execute({ id: canonicalSunoAlbum.id }));
assert.equal(sunoAlbum.tracks.length, 30);
assert.ok(sunoAlbum.tracks.every((track) => track.catalogSong));
const albumSongs = JSON.parse(await getTool('list_songs').execute({ album: canonicalSunoAlbum.name }));
assert.equal(albumSongs.totalResults, new Set(canonicalSunoAlbum.trackIds).size);
assert.ok(albumSongs.items.every((song) => song.albumLinks.some((membership) => membership.id === canonicalSunoAlbum.id)));
const sunoAlbumTwo = JSON.parse(await getTool('get_suno_album').execute({ id: canonicalSunoAlbumTwo.id }));
assert.equal(sunoAlbumTwo.tracks.length, 24);
assert.ok(sunoAlbumTwo.tracks.every((track) => track.catalogSong));
const sunoElectronicAlbum = JSON.parse(await getTool('get_suno_album').execute({ id: canonicalElectronicAlbum.id }));
assert.equal(sunoElectronicAlbum.tracks.length, 33);
assert.ok(sunoElectronicAlbum.tracks.every((track) => track.catalogSong));
const updates = JSON.parse(await getTool('get_catalog_updates_since').execute({ since: '2026-01-01', kind: 'generated', limit: 5 }));
assert.ok(updates.totalResults > 0 && updates.items.length === 5);
const promptingResult = JSON.parse(await getTool('get_suno_prompting_guide').execute({}));
assert.equal(promptingResult.guide.formula, catalog.guides.sunoPrompting.formula);
assert.equal(promptingResult.guide.pageUrl, `${catalog.site}/suno-prompting-guide/`);
assert.equal(promptingResult.guide.genreFamilies.length, 4);
assert.equal(promptingResult.guide.recipes.length, 16);
const promptingSections = JSON.parse(await getTool('get_suno_prompting_section').execute({}));
assert.ok(promptingSections.sections.includes('vocals') && promptingSections.sections.includes('troubleshooting'));
const vocals = JSON.parse(await getTool('get_suno_prompting_section').execute({ section: 'vocals' }));
assert.equal(vocals.section, 'vocals');
assert.equal(vocals.content.dimensions.length, catalog.guides.sunoPrompting.vocalDimensions.length);
const promptingSearch = JSON.parse(await getTool('search_suno_prompting_guide').execute({ query: 'close-mic', limit: 5 }));
assert.ok(promptingSearch.totalResults > 0);
assert.ok(promptingSearch.items.every((item) => item.value.toLowerCase().includes('close-mic')));
const parenthesesSearch = JSON.parse(await getTool('search_suno_prompting_guide').execute({ query: 'parentheses', limit: 10 }));
assert.ok(parenthesesSearch.totalResults > 0);
assert.ok(parenthesesSearch.items.some((item) => item.path.includes('lyrics.parentheticalRhythm')));
assert.ok(promptingPage.includes('id="parenthetical-rhythm"'));
assert.ok(promptingPage.includes('Write a vocal rhythm the model can sing'));
assert.ok(promptingPage.includes('(TA-ta-ta, TA-ta-ta, TA-ta)'));
const composedPrompt = JSON.parse(await getTool('compose_suno_prompt').execute({ genre: 'art rock', tempoGroove: '104 BPM in 7/8', instruments: 'angular clean guitar and elastic bass', vocal: 'theatrical baritone', ending: 'hard stop', exclude: 'arena drums' }));
assert.equal(composedPrompt.stylePrompt, 'art rock, 104 BPM in 7/8, angular clean guitar and elastic bass, theatrical baritone, hard stop');
assert.equal(composedPrompt.exclude, 'arena drums');
const composedPromptWithLists = JSON.parse(await getTool('compose_suno_prompt').execute({ genre: 'indie folk', instruments: ['fingerpicked acoustic guitar', 'upright bass'], production: ['warm tape saturation'], exclude: ['EDM drops', 'trap hi-hats'] }));
assert.equal(composedPromptWithLists.stylePrompt, 'indie folk, fingerpicked acoustic guitar, upright bass, warm tape saturation');
assert.equal(composedPromptWithLists.exclude, 'EDM drops, trap hi-hats');
const transposed = JSON.parse(await getTool('transpose_chord_progression').execute({ key: 'D', progression: 'I-V-vi-IV' }));
assert.deepEqual(transposed.chords, ['D', 'A', 'Bm', 'G']);
const meterPrompt = JSON.parse(await getTool('design_meter_prompt').execute({ meter: '7/8', grouping: '2+2+3', bpm: 112 }));
assert.deepEqual(meterPrompt.accentPositions, [1, 3, 5]);
assert.ok(meterPrompt.promptClause.includes('7/8 grouped 2+2+3'));
const invalidMeter = JSON.parse(await getTool('design_meter_prompt').execute({ meter: '7/8', grouping: '3+3' }));
assert.ok(invalidMeter.error);
const diagnosis = JSON.parse(await getTool('diagnose_suno_result').execute({ symptom: 'odd meter sounds like 4/4' }));
assert.ok(diagnosis.nextExperiment.includes('grouping'));
const blueprint = JSON.parse(await getTool('build_arrangement_blueprint').execute({ form: 'Concept-album finale' }));
assert.equal(blueprint.blueprint.name, 'Concept-album finale');
const styleBible = JSON.parse(await getTool('create_album_style_bible').execute({ identity: 'theatrical art rock', harmonicPalette: 'D minor and F major', motif: 'rising three-note figure' }));
assert.equal(styleBible.styleBible.length, 3);
const theoryGuide = JSON.parse(await getTool('get_music_theory_guide').execute({}));
assert.equal(theoryGuide.guide.pageUrl, `${catalog.site}/music-theory/`);
assert.ok(theoryGuide.guide.scaleFamilies.length >= 18);
const theorySections = JSON.parse(await getTool('get_music_theory_section').execute({}));
assert.ok(theorySections.sections.includes('scales') && theorySections.sections.includes('progressions'));
const dMajor = JSON.parse(await getTool('build_scale').execute({ root: 'D', scale: 'Major' }));
assert.deepEqual(dMajor.notes, ['D', 'E', 'F-sharp', 'G', 'A', 'B', 'C-sharp']);
const cMinor7 = JSON.parse(await getTool('build_chord').execute({ root: 'C', chord: 'Minor 7' }));
assert.deepEqual(cMinor7.notes, ['C', 'E-flat', 'G', 'B-flat']);
const romanProgression = JSON.parse(await getTool('translate_roman_progression').execute({ root: 'D', progression: 'I-V-vi-IV' }));
assert.deepEqual(romanProgression.chords, ['D', 'A', 'Bm', 'G']);
const theoryPalette = JSON.parse(await getTool('suggest_theory_palette').execute({ vibe: 'dreamlike' }));
assert.ok(theoryPalette.matches.length > 0);
const pairs = JSON.parse(await getTool('list_reimaginings').execute({}));
assert.equal(pairs.pairs.length, catalog.counts.reimagined);
assert.ok(pairs.pairs.every((pair) => pair.original?.pageUrl));
const sampleTools = JSON.parse(await getTool('get_sample_maker_tools').execute({}));
assert.deepEqual(Object.keys(sampleTools.tools), ['melody', 'drum', 'chords']);
assert.equal(sampleTools.tools.melody.url, `${catalog.site}/melody-sample-maker/`);
assert.equal(sampleTools.tools.chords.url, `${catalog.site}/chord-progression-maker/`);
const chordLength = JSON.parse(await getTool('get_sample_maker_tools').execute({ tool: 'chords', bpm: 100, bars: 4, beatsPerBar: 4, repeats: 3 }));
assert.equal(chordLength.wavLength.bars, 12);
const generatedChords = JSON.parse(await getTool('generate_chord_progression').execute({ key: 'G', mode: 'mixolydian', length: 8, flavor: 'mixed', bpm: 110 }));
assert.equal(generatedChords.chords.length, 8);
assert.ok(generatedChords.openUrl.includes('/chord-progression-maker/?chords='));
const builtChords = JSON.parse(await getTool('build_chord_progression').execute({ chords: [{ root: 'C', type: 'maj7' }, { root: 'A', type: 'min7' }, { root: 'D', type: 'min7' }, { root: 'G', type: '7' }], bpm: 120, beatsPerChord: 4, repeats: 3 }));
assert.deepEqual(builtChords.chords.map((c) => c.symbol), ['Cmaj7', 'Am7', 'Dm7', 'G7']);
assert.equal(builtChords.exportDurationSeconds, 24);
const drumLength = JSON.parse(await getTool('get_sample_maker_tools').execute({ tool: 'drum', bpm: 120, repeats: 10 }));
assert.equal(drumLength.wavLength.seconds, 80);
assert.equal(drumLength.wavLength.frames, 80 * 44100);
const shortDrum = JSON.parse(await getTool('get_sample_maker_tools').execute({ tool: 'drum', bpm: 90, bars: 2, repeats: 3 }));
assert.equal(shortDrum.wavLength.bars, 6);
assert.equal(shortDrum.wavLength.frames, Math.round(((6 * 4 * 60) / 90) * 44100));
const melodyLength = JSON.parse(await getTool('get_sample_maker_tools').execute({ tool: 'melody', bpm: 90, bars: 160 }));
assert.equal(melodyLength.wavLength.frames, Math.round(((160 * 4 * 60) / 90) * 44100));
const perspective = JSON.parse(await getTool('get_ai_music_perspective').execute({}));
assert.equal(perspective.url, aiPerspectiveUrl);
assert.equal(perspective.author, 'Alex Merced');

const topSnapshot = JSON.parse(read('src/data/top-songs.json'));
const topPage = read('dist/top-songs/index.html');
assert.ok(sitemap.includes('<loc>https://alexmercedmusic.com/top-songs/</loc>'));
assert.ok(topPage.includes('Top 100 songs'));
assert.ok(topSnapshot.items.length <= 100);
assert.ok(topSnapshot.items.every((item) => songSlugs.has(item.song)), 'The ranked songs must have song pages.');
assert.ok(topSnapshot.items.every((item) => topPage.includes(`/songs/${item.song}/`)), 'Ranked song links are missing.');

console.log(`Validated ${catalog.songs.length} song pages, ${catalog.videos.length} video pages, ${catalog.albums.length} album pages, ${catalog.songs.reduce((count, song) => count + song.links.length, 0)} listening links, rich source metadata, feeds, social images, sitemap coverage, structured data, and ${registered.length} WebMCP tools.`);
