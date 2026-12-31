import {
  acousticTracks,
  allReimagined,
  albums,
  distributedReleases,
  electronicRuntime,
  electronicStats,
  electronicTracks,
  platforms,
  featuredReimaginingAlbums,
  sunoCovers,
  sunoAlbums,
  sunoPublishedCount,
  sunoSongs,
  sunoStyle,
  youtubeMetadata,
  type Era,
  type TrackLink,
} from './catalog';
import { sunoPromptingGuide } from './suno-prompting-guide';
import { musicTheoryGuide } from './music-theory-guide';
import spotifyTracksData from './spotify-tracks.json';
import mp3Uploads from './mp3-uploads.json';
import mp3Matches from './mp3-matches.json';

export const SITE = 'https://alexmercedmusic.com';
export const CATALOG_SCHEMA_VERSION = '2.2.0';
export const CATALOG_UPDATED_AT = '2026-12-31';

export type SongKind = 'archive' | 'electronic' | 'reimagined' | 'generated';

export type CatalogLink = TrackLink & {
  label: string;
  versionRole: 'recording' | 'generation';
};

export type CatalogSong = {
  id: string;
  slug: string;
  title: string;
  era: Era;
  kind: SongKind;
  pageUrl: string;
  description: string;
  links: CatalogLink[];
  downloads: Array<{ url: string; fileName: string; sizeBytes: number }>;
  length?: string;
  seconds?: number;
  posted?: string;
  album?: string;
  albumId?: string;
  albumPageUrl?: string;
  albumLinks: Array<{ id: string; title: string; pageUrl: string; sourceUrl: string; platform: 'Suno' | 'Spotify' }>;
  style?: string;
  createdAt?: string;
  durationSeconds?: number;
  catalogedAt: string;
  genres?: string[];
  imageUrl?: string;
  imageLargeUrl?: string;
  embedUrl?: string;
  model?: string;
  lyrics?: string;
  creationMethod: string;
  originalTrackId?: string;
  originalPageUrl?: string;
  reimaginedTrackIds?: string[];
  reimaginedPageUrls?: string[];
  acousticSourceId?: string;
  acousticSourcePageUrl?: string;
  acousticVersionIds?: string[];
  acousticVersionPageUrls?: string[];
  videoIds: string[];
  relatedVideoIds: string[];
};

export type CatalogVideo = {
  id: string;
  youtubeId: string;
  title: string;
  pageUrl: string;
  watchUrl: string;
  embedUrl: string;
  imageUrl: string;
  publishedAt: string;
  durationSeconds?: number;
  channelPosition: number;
  videoType: 'short' | 'video';
  songIds: string[];
  relatedSongIds: string[];
};

export type CatalogAlbum = {
  id: string;
  slug: string;
  title: string;
  pageUrl: string;
  sourceUrl: string;
  released: string;
  trackIds: string[];
};

export const slugify = (value: string) => value
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '') || 'untitled';

const hash = (value: string) => {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(36);
};

const sourceLabel: Record<TrackLink['source'], string> = {
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
  'soundcloud-albums': 'SoundCloud album',
  reverbnation: 'ReverbNation',
  suno: 'Suno',
  spotify: 'Spotify',
};

const sourceFromUrl = (url: string): TrackLink['source'] => {
  if (url.includes('youtube.com')) return 'youtube';
  if (url.includes('suno.com')) return 'suno';
  if (url.includes('spotify.com')) return 'spotify';
  if (url.includes('reverbnation.com')) return 'reverbnation';
  return 'soundcloud';
};

const linksFor = (
  links: TrackLink[] | undefined,
  fallback: string | undefined,
  versionRole: CatalogLink['versionRole'],
): CatalogLink[] => {
  const sourceLinks = links?.length
    ? links
    : fallback
      ? [{ source: sourceFromUrl(fallback), url: fallback }]
      : [];
  const seen = new Set<string>();
  return sourceLinks
    .filter((link) => {
      if (seen.has(link.url)) return false;
      seen.add(link.url);
      return true;
    })
    .map((link) => ({
      ...link,
      label: link.label ?? sourceLabel[link.source],
      versionRole,
    }));
};

type SongSeed = Omit<CatalogSong, 'id' | 'slug' | 'pageUrl' | 'albumLinks' | 'downloads' | 'originalTrackId' | 'originalPageUrl' | 'reimaginedTrackIds' | 'reimaginedPageUrls' | 'acousticSourceId' | 'acousticSourcePageUrl' | 'acousticVersionIds' | 'acousticVersionPageUrls' | 'videoIds' | 'relatedVideoIds'> & {
  key: string;
  originalTitle?: string;
  originalEra?: Era;
};

type DerivedSeed = SongSeed & {
  id: string;
  slug: string;
  pageUrl: string;
  originalTrackId?: string;
  originalPageUrl?: string;
};

const albumSlugs = new Map(albums.map((album) => [album.title, slugify(album.title)]));
const youtubeId = (url?: string) => url ? new URL(url).searchParams.get('v') ?? undefined : undefined;
const youtubeDetails = (url?: string) => {
  const id = youtubeId(url);
  return id ? youtubeMetadata[id] : undefined;
};
const youtubeDetailsFromLinks = (links?: TrackLink[]) => youtubeDetails(links?.find((link) => link.source === 'youtube')?.url);
const sunoCoverByUrl = new Map(sunoCovers.map((track) => [track.url, track]));
const formatDate = (value?: string) => value ? new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(value)) : undefined;
const sunoDescription = (track: (typeof sunoSongs)[number]) => {
  const genre = track.genres?.[0] ? ` blending ${track.genres[0]}` : '';
  const published = track.createdAt ? `, published ${formatDate(track.createdAt)}` : '';
  const suffix = '. Listen and explore the song.';
  const detailed = `${track.title} is a Suno song by Alex Merced${genre}${published}${suffix}`;
  return detailed.length <= 160
    ? detailed
    : `${track.title} is a Suno song by Alex Merced${genre}${suffix}`;
};

const youtubeOnlySongs = [
  { id: 'AglO_AXpMVo', title: 'Never Enough' },
  { id: 'vuAZcKCcbCQ', title: 'Step By Step' },
  { id: 'vJ3ywxrzpAs', title: 'Wear Your Own Name' },
  { id: '-gkX8ZOwBgY', title: 'Yo Soy Alex!' },
  { id: 'TNHeX9Y1fPM', title: 'The Open Agentic Platform' },
  { id: 'mLWTN0PMRas', title: 'Open Architecture' },
];

const seeds: SongSeed[] = [
  ...acousticTracks.map((track) => {
    const source = youtubeDetails(track.url);
    return ({
    key: track.url ?? track.title,
    title: track.title,
    era: 'acoustic' as const,
    kind: 'archive' as const,
    description: `${track.title} is an acoustic recording by Alex Merced${source?.publishedAt ? `, published ${formatDate(source.publishedAt)}` : ''}. Hear the original and any reimagined versions.`,
    links: linksFor(track.links, track.url, 'recording'),
    length: track.length,
    posted: track.posted,
    createdAt: source?.publishedAt,
    catalogedAt: CATALOG_UPDATED_AT,
    imageUrl: source?.imageUrl,
    creationMethod: 'Written and performed by Alex Merced; preserved as an acoustic archive recording.',
  }); }),
  ...electronicTracks.map((track) => {
    const source = youtubeDetailsFromLinks(track.links);
    return ({
    key: track.url,
    title: track.title,
    era: 'electronic' as const,
    kind: 'electronic' as const,
    description: `${track.title} is an electronic track produced by Alex Merced${track.album ? ` for ${track.album}` : ''}. Find places to listen.`,
    links: linksFor(track.links, track.url, 'recording'),
    seconds: track.seconds,
    album: track.album,
    albumId: track.album ? `album:${albumSlugs.get(track.album)}` : undefined,
    albumPageUrl: track.album ? `${SITE}/albums/${albumSlugs.get(track.album)}/` : undefined,
    createdAt: source?.publishedAt,
    catalogedAt: CATALOG_UPDATED_AT,
    imageUrl: source?.imageUrl,
    creationMethod: 'Produced by Alex Merced in FL Studio.',
  }); }),
  ...allReimagined.map((track) => {
    const latestSunoLink = [...(track.links ?? [])].reverse().find((link) => link.label?.startsWith('Suno album'))
      ?? [...(track.links ?? [])].reverse().find((link) => link.source === 'suno');
    const source = latestSunoLink ? sunoCoverByUrl.get(latestSunoLink.url) : undefined;
    return ({
    key: track.url ?? track.title,
    title: track.title,
    era: 'ai' as const,
    kind: 'reimagined' as const,
    description: `${track.title} reimagines an earlier Alex Merced recording as ${track.style.toLowerCase()}. Hear the original and new version.`,
    links: linksFor(track.links, track.url, 'generation'),
    length: track.length,
    style: track.style,
    originalTitle: track.original,
    originalEra: track.originalEra ?? 'acoustic',
    createdAt: source?.createdAt,
    catalogedAt: CATALOG_UPDATED_AT,
    durationSeconds: source?.durationSeconds,
    genres: source?.genres,
    imageUrl: source?.imageUrl,
    imageLargeUrl: source?.imageLargeUrl,
    embedUrl: source?.embedUrl,
    model: source?.model,
    lyrics: source?.lyrics,
    creationMethod: `Alex revisited an earlier composition with Suno as ${track.style.toLowerCase()}.`,
  }); }),
  ...sunoSongs.map((track) => ({
    key: track.url ?? track.title,
    title: track.title,
    era: 'ai' as const,
    kind: 'generated' as const,
    description: sunoDescription(track),
    links: linksFor(track.links, track.url, 'generation'),
    length: track.length,
    posted: track.posted,
    createdAt: track.createdAt,
    catalogedAt: CATALOG_UPDATED_AT,
    durationSeconds: track.durationSeconds,
    genres: track.genres,
    imageUrl: track.imageUrl,
    imageLargeUrl: track.imageLargeUrl,
    embedUrl: track.embedUrl,
    model: track.model,
    lyrics: track.lyrics,
    creationMethod: 'Alex created this song with Suno, shaping its musical direction and choosing the final version.',
  })),
  ...youtubeOnlySongs.map(({ id, title }) => {
    const video = youtubeMetadata[id];
    const url = `https://www.youtube.com/watch?v=${id}`;
    return {
      key: url,
      title,
      era: 'ai' as const,
      kind: 'generated' as const,
      description: `${title} is an AI-generated song by Alex Merced. Watch it on YouTube or download the recording.`,
      links: linksFor(undefined, url, 'generation'),
      createdAt: video.publishedAt,
      catalogedAt: CATALOG_UPDATED_AT,
      durationSeconds: video.durationSeconds,
      imageUrl: video.imageUrl,
      creationMethod: 'Alex created this song using AI, including an AI version of his voice, and published the music video on YouTube.',
    };
  }),
  {
    key: 'https://open.spotify.com/track/2hZla3Hvj8iVDFtde2LZN4',
    title: 'Hope',
    era: 'ai',
    kind: 'generated',
    description: 'Hope is a song by Alex Merced on A Collection of Songs that Exist, Vol. 3. Listen on Spotify.',
    links: linksFor(undefined, 'https://open.spotify.com/track/2hZla3Hvj8iVDFtde2LZN4', 'generation'),
    createdAt: '2026-10-12',
    catalogedAt: CATALOG_UPDATED_AT,
    durationSeconds: 209,
    creationMethod: 'Released by Alex Merced on Spotify.',
  },
  {
    key: 'https://open.spotify.com/track/2q19Zd3SJaCYhqrhjeRYhb',
    title: "The One Who Can't Be Love",
    era: 'ai',
    kind: 'reimagined',
    description: "The One Who Can't Be Love is an Alex Merced voice AI reimagining of an earlier acoustic song, released on Spotify.",
    links: linksFor(undefined, 'https://open.spotify.com/track/2q19Zd3SJaCYhqrhjeRYhb', 'generation'),
    originalTitle: "Alex Merced - The One Who Can't Be Loved",
    originalEra: 'acoustic',
    createdAt: '2026-10-02',
    catalogedAt: CATALOG_UPDATED_AT,
    durationSeconds: 223,
    creationMethod: 'Alex Merced voice AI reimagining released on Spotify.',
  },
];

const slugCounts = new Map<string, number>();
for (const seed of seeds) slugCounts.set(slugify(seed.title), (slugCounts.get(slugify(seed.title)) ?? 0) + 1);
const preservedSongSlugs: Record<string, string> = {
  'song:generated:1hl743t': 'a-little-warmth-generated-1hl743',
  'song:generated:1mwajza': 'a-little-warmth-generated-1mwajz',
  'song:generated:1ifur4s': 'a-softer-answer-generated-1ifur4',
  'song:generated:15x8ert': 'a-softer-answer-generated-15x8er',
  'song:generated:13txi8w': 'better-days-are-coming-generated-13txi8',
  'song:generated:kv7zwi': 'better-days-are-coming-generated-kv7zwi',
  'song:generated:1i1ew88': 'borrowed-hour-generated-1i1ew8',
  'song:generated:1at6ufk': 'borrowed-hour-generated-1at6uf',
  'song:generated:1xmlnsh': 'borrowed-parts-generated-1xmlns',
  'song:generated:ox05r1': 'borrowed-parts-generated-ox05r1',
  'song:generated:1plqbtb': 'carry-the-seed-generated-1plqbt',
  'song:generated:15fljy7': 'carry-the-seed-generated-15fljy',
  'song:generated:th3yf7': 'exhibit-of-the-unfortunate-generated-th3yf7',
  'song:generated:1rr7z9d': 'exhibit-of-the-unfortunate-generated-1rr7z9',
  'song:generated:1fob2d2': 'give-and-take-generated-1fob2d',
  'song:generated:1dkm440': 'give-and-take-generated-1dkm44',
  'song:generated:n684hk': 'house-of-cards-generated-n684hk',
  'song:generated:1xofchb': 'house-of-cards-generated-1xofch',
  'song:generated:wr1yev': 'how-could-i-deserve-you-generated-wr1yev',
  'song:generated:1hx3e0j': 'how-could-i-deserve-you-generated-1hx3e0',
  'song:generated:1gthgfu': 'how-could-i-deserve-you-generated-1gthgf',
  'song:generated:1o5lpya': 'i-want-to-be-gentle-generated-1o5lpy',
  'song:generated:1vpz1nm': 'i-want-to-be-gentle-generated-1vpz1n',
  'song:generated:1tyr4im': 'keep-a-place-for-me-generated-1tyr4i',
  'song:generated:dhq6tc': 'keep-a-place-for-me-generated-dhq6tc',
  'song:generated:10cb8ua': 'mercy-hand-to-hand-generated-10cb8u',
  'song:generated:131vfsy': 'mercy-hand-to-hand-generated-131vfs',
  'song:generated:wytwje': 'more-than-i-earned-generated-wytwje',
  'song:generated:7jmfg2': 'more-than-i-earned-generated-7jmfg2',
  'song:generated:1bdj4ae': 'one-more-name-generated-1bdj4a',
  'song:generated:1rhnkm2': 'one-more-name-generated-1rhnkm',
  'song:generated:14jz6gl': 'one-name-two-hungers-generated-14jz6g',
  'song:generated:uusui9': 'one-name-two-hungers-generated-uusui9',
  'song:generated:szmrtz': 'one-small-mercy-generated-szmrtz',
  'song:generated:r26b63': 'one-small-mercy-generated-r26b63',
  'song:generated:rxlv5i': 'pull-the-pin-generated-rxlv5i',
  'song:generated:1tzym42': 'pull-the-pin-generated-1tzym4',
  'song:generated:v2173k': 'rest-beside-me-generated-v2173k',
  'song:generated:1r8iua5': 'rest-beside-me-generated-1r8iua',
  'song:generated:xelvbn': 'rough-seams-generated-xelvbn',
  'song:generated:108tvkw': 'rough-seams-generated-108tvk',
  'song:generated:1losk0c': 'small-mercies-generated-1losk0',
  'song:generated:8iur8b': 'small-mercies-generated-8iur8b',
  'song:generated:6w8ar5': 'stay-on-the-line-generated-6w8ar5',
  'song:generated:1w6qrkg': 'stay-on-the-line-generated-1w6qrk',
  'song:generated:151s5ox': 'still-becoming-generated-151s5o',
  'song:generated:vewlcc': 'still-becoming-generated-vewlcc',
  'song:generated:ikyhcb': 'tend-the-wound-generated-ikyhcb',
  'song:generated:wmmfmg': 'tend-the-wound-generated-wmmfmg',
  'song:generated:1eheobc': 'the-next-small-step-generated-1eheob',
  'song:generated:v0zltq': 'the-next-small-step-generated-v0zltq',
  'song:generated:q9o7zs': 'this-life-is-mine-generated-q9o7zs',
  'song:generated:1ahgg6o': 'this-life-is-mine-generated-1ahgg6',
  'song:generated:zqkens': 'this-little-hour-generated-zqkens',
  'song:generated:fxjysl': 'this-little-hour-generated-fxjysl',
  'song:generated:2txyqq': 'this-one-is-mine-generated-2txyqq',
  'song:generated:nhuoym': 'this-one-is-mine-generated-nhuoym',
  'song:generated:rbnll3': 'too-many-hearts-generated-rbnll3',
  'song:generated:5bv3fc': 'too-many-hearts-generated-5bv3fc',
  'song:generated:hbsmj': 'two-rooms-in-one-house-generated-hbsmj',
  'song:generated:1qzlgql': 'two-rooms-in-one-house-generated-1qzlgq',
  'song:generated:1rliiil': 'when-the-road-runs-out-of-generated-1rliii',
  'song:generated:19025mi': 'when-the-road-runs-out-of-generated-19025m',

  // Keep established URLs when newly published songs reuse these titles.
  'song:generated:hpmovg': 'goodbye-to-the-almost',
  'song:generated:1ghvtok': 'another-life',
  'song:generated:7h6q2q': 'one-more-step',
  'song:generated:1ejo2gr': 'lives-i-never-lived',
  'song:generated:y0sel1': 'you-can-rest-here-generated-y0sel1',
  'song:generated:udyoie': 'hope-is-a-hand-generated-udyoie',
};

const provisional: DerivedSeed[] = seeds.map((seed) => {
  const base = slugify(seed.title);
  const id = `song:${seed.kind}:${hash(seed.key)}`;
  const slug = preservedSongSlugs[id] ?? (slugCounts.get(base) === 1 ? base : `${base}-${seed.kind}-${hash(seed.key).slice(0, 6)}`);
  return { ...seed, id, slug, pageUrl: `${SITE}/songs/${slug}/` };
});

const originalsByEraAndTitle = new Map(provisional
  .filter((song) => song.kind === 'archive' || song.kind === 'electronic')
  .map((song) => [`${song.era}:${song.title}`, song]));

const reimaginedWithOriginals: DerivedSeed[] = provisional.map((song) => {
  if (song.kind !== 'reimagined' || !song.originalTitle) return song;
  const original = originalsByEraAndTitle.get(`${song.originalEra ?? 'acoustic'}:${song.originalTitle}`);
  return {
    ...song,
    originalTrackId: original?.id,
    originalPageUrl: original?.pageUrl,
  };
});

const rebuildsByOriginal = new Map<string, typeof reimaginedWithOriginals>();
for (const song of reimaginedWithOriginals) {
  if (!song.originalTrackId) continue;
  const related = rebuildsByOriginal.get(song.originalTrackId) ?? [];
  related.push(song);
  rebuildsByOriginal.set(song.originalTrackId, related);
}

const baseSongs = reimaginedWithOriginals.map(({ key: _key, originalTitle: _originalTitle, originalEra: _originalEra, ...song }) => {
  if (song.id === "song:archive:8abvo5") song.title = "Alex Merced - The One Who Can't Be Loved (3:04 Recording)";
  const rebuilds = rebuildsByOriginal.get(song.id) ?? [];
  return {
    ...song,
    ...(rebuilds.length ? {
      reimaginedTrackIds: rebuilds.map((item) => item.id),
      reimaginedPageUrls: rebuilds.map((item) => item.pageUrl),
    } : {}),
  };
});

const generatedAcousticAlbum = sunoAlbums.find((album) => album.id === '1b7a483c-4a8e-40a0-9d59-b3d5d1b65a71');
const generatedAcousticTrackIds = new Set(generatedAcousticAlbum?.trackIds ?? []);
const normalizeAcousticTitle = (title: string) => slugify(title
  .replace(/\s*\(acoustic(?: version)?\)\s*$/i, '')
  .replace(/\s*\(v\d+\)\s*$/i, ''));
const acousticSourceOverrides: Record<string, string> = {
  // Two earlier songs share each title. The selected versions match the new arrangements.
  'ea20960d-3ae7-4947-9ca7-46c2fb1c21cc': '204cc035-a481-4d21-9963-a8f8e45888d0',
  '1a47c72e-0ff6-4c76-9409-a8a781d3fea0': '7e47b964-26a7-4bbd-acbc-c2e56d200fa5',
};
const sunoId = (track: (typeof sunoSongs)[number]) => track.url?.split('/').at(-1) ?? '';
const sunoSongById = new Map(sunoSongs.map((track) => [sunoId(track), track]));
const catalogSongBySunoId = new Map(baseSongs.flatMap((song) => song.links
  .filter((link) => link.source === 'suno')
  .map((link) => [link.url.split('/').at(-1)!, song] as const)));
const acousticSourceByVersionId = new Map<string, typeof baseSongs[number]>();
const acousticVersionsBySourceId = new Map<string, typeof baseSongs>();
for (const trackId of generatedAcousticTrackIds) {
  const track = sunoSongById.get(trackId);
  const version = catalogSongBySunoId.get(trackId);
  if (!track || !version) throw new Error(`Missing generated acoustic album track ${trackId}.`);
  const candidates = sunoSongs.filter((candidate) => !generatedAcousticTrackIds.has(sunoId(candidate))
    && normalizeAcousticTitle(candidate.title) === normalizeAcousticTitle(track.title));
  const sourceTrack = acousticSourceOverrides[trackId]
    ? candidates.find((candidate) => sunoId(candidate) === acousticSourceOverrides[trackId])
    : candidates.length === 1 ? candidates[0] : undefined;
  const source = sourceTrack && catalogSongBySunoId.get(sunoId(sourceTrack));
  if (!source) throw new Error(`A unique earlier Suno song is required for ${track.title} (${trackId}).`);
  acousticSourceByVersionId.set(version.id, source);
  const versions = acousticVersionsBySourceId.get(source.id) ?? [];
  versions.push(version);
  acousticVersionsBySourceId.set(source.id, versions);
}

const normalizeVideoTitle = (value: string) => value
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/^clip:\s*/i, '')
  .replace(/^new song\s+/i, '')
  .replace(/^free mp3 of\s+/i, '')
  .replace(/\s+at\s+alexmercedmusic\.com\s*$/i, '')
  .replace(/^alex merced\s*[-–:]\s*/i, '')
  .replace(/\s*\|\s*alex merced(?:\s*\(promo\))?\s*$/i, '')
  .replace(/^.*\bchapter\s+\d+\s*[:–-]\s*/i, '')
  .replace(/\s*\(promo\)\s*$/i, '')
  .replace(/\s*[-–:]\s*anime\s+music\s+video\s*$/i, '')
  .replace(/\s*[-–:]\s*sing\s+a\s*long\s+visualizer(?:\s*#\d+)?\s*$/i, '')
  .replace(/\s*\((?:9x16|16x9) version\)\s*$/i, '')
  .replace(/(?:\s+#[\p{L}\p{N}_]+)+\s*$/u, '')
  .replace(/\s*[([][^)\]]*(?:cover|music video|theme song|alexmercedmusic\.com)[^)\]]*[)\]]\s*$/i, '')
  .replace(/\s*[([]\s*(?:official\s+)?(?:ai[- ]generated\s+)?(?:music\s+)?(?:video|song)(?:\s+video)?\s*[)\]]\s*$/i, '')
  .replace(/\s+music video\s*$/i, '')
  .replace(/\s*[-–|:]\s*(?:official\s+)?(?:ai[- ]generated\s+)?(?:music\s+)?(?:video|song)(?:\s+video)?\s*$/i, '')
  .replace(/\b(?:official music video|ai[- ]generated song)\b/gi, '')
  .replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/gi, ' ')
  .trim()
  .toLowerCase();

const videoTitleAliases: Record<string, string[]> = {
  'crooked clown': ['crooked crown'],
  'if no else i will': ['if no one else i will'],
  'let the love go one': ['let the love go on'],
  'you deserve the love that stays': ['you deserve a love that stays'],
  'break the frame': ['break the frame and come through'],
  'where the map runs thin': ['where the map runs thin v2'],
  'pho and bahn mi': ['pho and banh mi'],
  'your open hands': ['open hands'],
  'the lake remembers iceberg': ['the lake remembers'],
  'solumn thoughts': ['solemn thoughts'],
  'try to forget': ['try to forget you'],
  'birthday': ['birthday song'],
  'the open lakehouse': ['the iceberg open lakehouse'],
  'beautiful buf': ['beautiful bug'],
  'i chose therefore i live': ['i chose therefore i lived'],
  'goodbye my ghosts shorts version': ['goodbye my ghosts'],
};

const sourceSongByYoutubeId = new Map(baseSongs.flatMap((song) => song.links
  .filter((link) => link.source === 'youtube')
  .flatMap((link) => {
    const id = youtubeId(link.url);
    return id ? [[id, song] as const] : [];
  })));
const verifiedSunoVideoMatches: Record<string, string> = {
  '7AQ7QCBXbn4': 'c04d2b05-e061-400f-907f-d0b277439e08',
  // The 207-second video matches the 206-second recording, not the earlier 192-second take.
  'XCImllQFatQ': '3da1614c-ea97-4d64-afef-e17d9f5db1b1',
  // The 122-second Short matches this Suno take, not the earlier 120-second version.
  'wAuR5arEOlM': '5bde2828-75c6-4a0f-ba52-d750d2bcbaf6',
  // Several Suno songs share this title. The 117-second video matches this 116-second album track.
  'KzIDlYp1-yI': '6a9613aa-0dae-4154-b7db-8aea5a0f244c',
  // These newer uploads use near-identical titles shared by older or alternate recordings.
  'AwgTlArFMwE': '54b08258-ad05-47fe-9f70-d4374b230911',
  'jKdPUaMGPyo': '92dc62d8-fd78-4550-a10c-d50612d0b92e',
  // The MP3's embedded Suno ID and 248-second runtime identify this take.
  'L4UEVSZhmeg': '60f590d9-ac7d-4d56-beec-c288658f00ce',
  // This Short directs listeners to the Paper Planets recording and its MP3.
  'c_Kg2WO_qYk': 'ed2426de-7f75-4838-b6d9-9a12e13c891c',
  // The 130-second full video matches the 129.88-second recording with the MP3.
  'Qtj5d81t_6I': 'c6c188bf-cc3c-41c5-a038-9e159d610c24',
  'ZwAVhgpFTvw': 'c6c188bf-cc3c-41c5-a038-9e159d610c24',
  // These uploads match the exact Suno IDs embedded in the released MP3 files.
  'WKTC09KI_K4': 'f659050f-cd1f-453e-b3df-301cb322a24f',
  'zWwDhuVzr5E': '0113761c-e5ce-4c2d-b4f2-b00cb3e10171',
  '-lGFsyvmiQ4': '3b46f793-c895-4a38-95fb-917c86221050',
  '7g-_k-aTuG8': '60123289-d1a3-4acb-abb9-291e2d082766',
  // The upload runtimes match these MP3-backed versions of similarly named songs.
  '2ffzLuMZG3E': 'f267937c-580e-4ee6-a147-a2d3454168f5',
  'Cd1dwQbOhv8': 'ff2de71a-e561-4433-839a-449992698425',
  // The promotional Short omits the leading "The" from the song title.
  '0kCuC8J6TGc': 'dd91a271-7edc-4f99-8c96-6c2d9339c25d',
  // This 314-second video matches the 313.56-second Prog Version and its MP3.
  'BqfzuA-S7DY': '9224c9f3-7434-4b77-88cb-194909018727',
  // These promotional Shorts name the exact published songs.
  'EWJ2JFr_5w4': '489066d2-ca53-4470-b1a9-d310ff71e72c',
  '7urhq1GTjd0': 'a4c925b1-96a1-4479-a764-9f346295b564',
  // Both 119-second videos match the 118.76-second MP3-backed take, not the later 190-second recording.
  'g7IcWBAHYN4': '5b6ca9ff-4ebf-4ff2-9acf-d150fe4a6481',
  'w8aYYCEXXMk': '5b6ca9ff-4ebf-4ff2-9acf-d150fe4a6481',
  // The new 119-second Short matches the same 118.76-second A Little Warmth recording.
  'WviZawIJQZI': '5b6ca9ff-4ebf-4ff2-9acf-d150fe4a6481',
  // The video runtimes match these MP3-backed recordings despite shortened titles.
  'Cj_MN7Bx34A': 'dd91a271-7edc-4f99-8c96-6c2d9339c25d',
  'EJb_xuj_jCg': '9224c9f3-7434-4b77-88cb-194909018727',
};
const verifiedCatalogVideoMatches: Record<string, string> = {
  // The video title omits the final "d" in Saved; the recording and MP3 use the full title.
  'mumXgayfMAM': 'song:generated:8adfk',
  // These Shorts use altered or repeated titles, but their runtimes match the reimagined recordings.
  '_Hg2jFO-Dgs': 'song:reimagined:1yvbn2f',
  'AB9jQTgjerQ': 'song:reimagined:vr0f0k',
  'FxkmCRc7jdU': 'song:reimagined:vx8k44',
  'rPxDk6b8NNA': 'song:reimagined:juufpu',
  'ohHAfq6SMog': 'song:reimagined:p221tf',
  // The upload titles identify these as original recordings, not the newer versions with similar names.
  '6J_cAqkxIcg': 'song:electronic:x0cg5f',
  'Va23KfjW_K0': 'song:electronic:1ck7jrq',
  'onoHGYzS4TA': 'song:electronic:1lj4sfj',
  'd6MVL-94fgw': 'song:electronic:1ufayz8',
  'ItDxvUjwczA': 'song:electronic:cu46sb',
  '314kbLmF5cU': 'song:electronic:1jud2jx',
  'oGxNZDlA7xo': 'song:electronic:fdqjcd',
  'gyyX--rJ2pY': 'song:archive:iwpra7',
  '-5FM9jUVUTc': 'song:archive:1j8epkh',
  'm90WN26C2SQ': 'song:archive:17xhs90',
  'Sl5sn1JTwzE': 'song:archive:1soddho',
  '6XGuxvESWbw': 'song:archive:1hnwutb',
  'ZPyjPBceqHc': 'song:archive:1uoyuly',
  'dHJ1QMrku5Y': 'song:archive:10owrso',
  'Wsvmt9-tgck': 'song:archive:bybuvq',
  'p420K5PNqws': 'song:archive:1bca8gn',
  'Kli2reRb95E': 'song:archive:1iyylhi',
  '8u0yOTs5Z40': 'song:archive:1rlx4zq',
  'c2Hr-etNrAY': 'song:electronic:a4ggiq',
  'NL-XfVS4vFM': 'song:electronic:6xymec',
  '6F7LEzvYHO8': 'song:electronic:7vm4c7',
  'K4GPpyYRhoQ': 'song:archive:1dhxl1z',
  '7xLMRFI_XW0': 'song:archive:1nbzti9',
  'Q4SZeGVZtiE': 'song:archive:8abvo5',
  '3TeD5aylkSY': 'song:archive:1xqe7he',
  'dTfbSFbXhCY': 'song:archive:1vah7to',
  'KVhl5lfczeA': 'song:archive:1cvzajg',
  'o1RpdmegPwU': 'song:archive:cf7s5a',
  'fxyrrNnGYVE': 'song:archive:2td6he',
};
const previousVideoTitles = new Map([
  ["song:generated:1hl743t", "A Little Warmth"],
  ["song:archive:8abvo5", "Alex Merced - The One Who Can't Be Loved"],
]);
const songsByNormalizedTitle = new Map<string, typeof baseSongs>();
for (const song of baseSongs) {
  const title = normalizeVideoTitle(previousVideoTitles.get(song.id) ?? song.title);
  const matches = songsByNormalizedTitle.get(title) ?? [];
  matches.push(song);
  songsByNormalizedTitle.set(title, matches);
}
const relatedSongIdsFor = (songIds: string[]) => {
  const ids = new Set(songIds);
  for (const id of songIds) {
    const song = baseSongs.find((candidate) => candidate.id === id);
    if (!song) continue;
    if (song.originalTrackId) ids.add(song.originalTrackId);
    for (const relatedId of song.reimaginedTrackIds ?? []) ids.add(relatedId);
    const acousticSource = acousticSourceByVersionId.get(song.id);
    if (acousticSource) ids.add(acousticSource.id);
    for (const version of acousticVersionsBySourceId.get(song.id) ?? []) ids.add(version.id);
  }
  return [...ids];
};

export const videos: CatalogVideo[] = Object.entries(youtubeMetadata)
  .filter(([, metadata]) => metadata.channelPosition)
  .map(([id, metadata]) => {
    const sourceSong = sourceSongByYoutubeId.get(id)
      ?? (verifiedSunoVideoMatches[id] ? catalogSongBySunoId.get(verifiedSunoVideoMatches[id]) : undefined)
      ?? baseSongs.find((song) => song.id === verifiedCatalogVideoMatches[id]);
    const normalizedTitle = normalizeVideoTitle(metadata.title ?? '');
    const matchTitles = [normalizedTitle, ...(videoTitleAliases[normalizedTitle] ?? [])];
    const titleMatches = matchTitles.flatMap((title) => songsByNormalizedTitle.get(title) ?? []);
    const songIds = [...new Set(sourceSong ? [sourceSong.id] : titleMatches.map((song) => song.id))];
    const videoType = metadata.videoType ?? (metadata.durationSeconds && metadata.durationSeconds <= 60 ? 'short' : 'video');
    return {
      id: `video:youtube:${id}`,
      youtubeId: id,
      title: metadata.title ?? id,
      pageUrl: `${SITE}/videos/${id.toLowerCase()}/`,
      watchUrl: videoType === 'short' ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      imageUrl: metadata.imageUrl ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      publishedAt: metadata.publishedAt,
      durationSeconds: metadata.durationSeconds,
      channelPosition: metadata.channelPosition!,
      videoType,
      songIds,
      relatedSongIds: relatedSongIdsFor(songIds),
    };
  })
  .sort((left, right) => left.channelPosition - right.channelPosition);

const sunoAlbumMembership = new Map<string, CatalogSong['albumLinks']>();
for (const album of sunoAlbums) {
  for (const trackId of album.trackIds) {
    const sourceUrl = `https://suno.com/song/${trackId}`;
    const membership = sunoAlbumMembership.get(sourceUrl) ?? [];
    membership.push({ id: album.id, title: album.name, pageUrl: `${SITE}${album.pageUrl}`, sourceUrl: album.url, platform: 'Suno' });
    sunoAlbumMembership.set(sourceUrl, membership);
  }
}

type SpotifyTrack = (typeof spotifyTracksData)[number];
const spotifyBaseTitle = (title: string) => title.replace(/\s*-\s*(?:actual\s+)?(?:original\s+acoustic|original|ai)\s+version$/i, '');
const normalizedSpotifyTitle = (title: string) => spotifyBaseTitle(title)
  .replace(/\s*\(pogs in my pocket\)/i, '')
  .replace(/\bbahn mi\b/i, 'banh mi')
  .replace(/\bmore than the pieces\b/i, 'more than pieces')
  .replace(/^new song\s+/i, '')
  .replace(/^alex merced\s*[-–:]\s*/i, '')
  .replace(/\s+video$/i, '')
  .replace(/\bsolumn\b/gi, 'solemn')
  .replace(/\bscars\b/gi, 'scar')
  .replace(/[^a-z0-9]+/gi, ' ')
  .trim().toLowerCase();
const songRuntime = (song: typeof baseSongs[number]) => song.durationSeconds ?? song.seconds
  ?? (song.length ? Number(song.length.split(':')[0]) * 60 + Number(song.length.split(':')[1]) : undefined);
// These Suno recordings were renamed after their Spotify releases were published.
const spotifyRenamedSunoTracks: Record<string, string> = {
  '6GMD75Dtq3nPvHOnlfp62k': 'ba3868e0-cd06-4eec-90d1-4bd9d1ab6783',
  '16Nlgj0uXOk4nin3puMvhw': 'fda80f97-bd46-4ab9-835e-0da64357e1fa',
  '1EJt15ANsgp2Hj7LtJMh1v': '678237b2-5700-4b38-8447-db2486908421',
  '3SnT0GfqHCe2YtM5mUCYpC': '6d8e733c-8100-475d-a8f3-f1e34204e959',
};
const matchSpotifyTrack = (track: SpotifyTrack) => {
  const renamedSunoId = spotifyRenamedSunoTracks[track.id];
  if (renamedSunoId) {
    const renamedSong = catalogSongBySunoId.get(renamedSunoId);
    if (!renamedSong) throw new Error(`Spotify track ${track.id} is missing its renamed Suno recording ${renamedSunoId}.`);
    return renamedSong;
  }
  if (track.id === '2q19Zd3SJaCYhqrhjeRYhb') {
    const standalone = baseSongs.find((song) => song.title === "The One Who Can't Be Love" && song.kind === 'reimagined');
    if (standalone) return standalone;
  }
  const kind: SongKind = /\s*-\s*(?:actual\s+)?(?:original\s+acoustic|original)\s+version$/i.test(track.title) ? 'archive'
    : /\s*-\s*ai\s+version$/i.test(track.title) ? 'reimagined' : 'generated';
  const title = normalizedSpotifyTitle(track.title);
  const candidates = baseSongs.filter((song) => song.kind === kind && normalizedSpotifyTitle(song.title) === title);
  // The original recording was uploaded as Eadd9 Improv before being released as Solumn Thoughts.
  if (!candidates.length && kind === 'archive' && title === 'solemn thoughts') {
    const original = baseSongs.find((song) => song.kind === 'archive' && song.title === 'Eadd9 Improv');
    if (original) return original;
  }
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) {
    const ranked = candidates.map((song) => ({ song, gap: Math.abs((songRuntime(song) ?? Infinity) - track.durationSeconds) })).sort((a, b) => a.gap - b.gap);
    if (ranked[0].gap + 2 < ranked[1].gap) return ranked[0].song;
  }
  throw new Error(`Spotify track ${track.title} (${track.id}) has ${candidates.length} matches; a unique match is required.`);
};
const spotifyMatches = spotifyTracksData.map((track) => {
  const release = distributedReleases.find((item) => item.links.some((link) => link.label === 'Spotify' && link.url === `https://open.spotify.com/album/${track.albumId}`));
  if (!release) throw new Error(`Spotify track ${track.id} has no verified release.`);
  return { track, song: matchSpotifyTrack(track), release };
});
const spotifyMatchesBySongId = new Map<string, typeof spotifyMatches>();
for (const match of spotifyMatches) {
  const matches = spotifyMatchesBySongId.get(match.song.id) ?? [];
  matches.push(match);
  spotifyMatchesBySongId.set(match.song.id, matches);
}

const downloadsBySongId = new Map<string, CatalogSong['downloads']>();
const uniqueMp3Uploads = [...new Map(mp3Uploads.files.map((file) => [file.sha256, file])).values()];
for (const upload of uniqueMp3Uploads) {
  const songId = (mp3Matches as Record<string, string>)[upload.sourcePath];
  if (!songId) continue;
  const downloads = downloadsBySongId.get(songId) ?? [];
  downloads.push({
    url: upload.url,
    fileName: upload.sourcePath.split('/').at(-1) ?? upload.sourcePath,
    sizeBytes: upload.sizeBytes,
  });
  downloadsBySongId.set(songId, downloads);
}

export const songs: CatalogSong[] = baseSongs.map((song) => ({
  ...song,
  downloads: downloadsBySongId.get(song.id) ?? [],
  ...(acousticSourceByVersionId.has(song.id) ? {
    acousticSourceId: acousticSourceByVersionId.get(song.id)!.id,
    acousticSourcePageUrl: acousticSourceByVersionId.get(song.id)!.pageUrl,
    description: `${song.title} is a generated acoustic version of ${acousticSourceByVersionId.get(song.id)!.title} by Alex Merced. Listen to both versions.`,
    creationMethod: `This acoustic arrangement was generated with Suno from Alex’s creative direction. Hear the earlier version of ${acousticSourceByVersionId.get(song.id)!.title} for comparison.`,
  } : {}),
  ...(acousticVersionsBySourceId.has(song.id) ? {
    acousticVersionIds: acousticVersionsBySourceId.get(song.id)!.map((version) => version.id),
    acousticVersionPageUrls: acousticVersionsBySourceId.get(song.id)!.map((version) => version.pageUrl),
  } : {}),
  links: [
    ...song.links,
    ...(spotifyMatchesBySongId.get(song.id) ?? []).filter(({ track }) => !song.links.some((link) => link.url === track.url)).map(({ track }) => ({
      source: 'spotify' as const,
      url: track.url,
      label: `Spotify: ${track.title}`,
      versionRole: song.kind === 'archive' || song.kind === 'electronic' ? 'recording' as const : 'generation' as const,
    })),
  ],
  albumLinks: [...new Map([
    ...song.links.flatMap((link) => sunoAlbumMembership.get(link.url) ?? []),
    ...(spotifyMatchesBySongId.get(song.id) ?? []).map(({ track, release }) => ({
      id: `spotify:album:${track.albumId}`,
      title: release.title,
      pageUrl: `https://open.spotify.com/album/${track.albumId}`,
      sourceUrl: `https://open.spotify.com/album/${track.albumId}`,
      platform: 'Spotify' as const,
    })),
  ].map((album) => [album.id, album])).values()],
  videoIds: videos.filter((video) => video.songIds.includes(song.id)).map((video) => video.id),
  relatedVideoIds: videos.filter((video) => video.relatedSongIds.includes(song.id)).map((video) => video.id),
}));

export const catalogDistributedReleases = distributedReleases.map((release) => ({
  ...release,
  tracks: spotifyMatches.filter((match) => match.release.title === release.title).map(({ track, song }) => ({
    title: track.title,
    url: track.url,
    songId: song.id,
    songPageUrl: song.pageUrl,
  })),
}));

export const catalogAlbums: CatalogAlbum[] = albums.map((album) => ({
  id: `album:${slugify(album.title)}`,
  slug: slugify(album.title),
  title: album.title,
  pageUrl: `${SITE}/albums/${slugify(album.title)}/`,
  sourceUrl: album.url,
  released: album.released,
  trackIds: songs
    .filter((song) => song.album === album.title)
    .map((song) => song.id),
}));

export const songById = new Map(songs.map((song) => [song.id, song]));
export const songBySlug = new Map(songs.map((song) => [song.slug, song]));
export const songByPrimaryUrl = new Map(songs.flatMap((song) => song.links.map((link) => [link.url, song] as const)));
export const albumById = new Map(catalogAlbums.map((album) => [album.id, album]));
export const videoById = new Map(videos.map((video) => [video.id, video]));
export const videoByYoutubeId = new Map(videos.map((video) => [video.youtubeId, video]));

export const catalogSunoAlbums = sunoAlbums.map(({ tracks: sourceTracks, ...album }) => ({
  ...album,
  pageUrl: `${SITE}${album.pageUrl}`,
  sourceTracks,
  trackIds: album.trackIds.flatMap((clipId) => {
    const song = songByPrimaryUrl.get(`https://suno.com/song/${clipId}`);
    return song ? [song.id] : [];
  }),
}));

export const publicCatalog = {
  schemaVersion: CATALOG_SCHEMA_VERSION,
  updatedAt: CATALOG_UPDATED_AT,
  site: SITE,
  counts: {
    songs: songs.length,
    acoustic: songs.filter((song) => song.era === 'acoustic').length,
    electronic: songs.filter((song) => song.era === 'electronic').length,
    reimagined: songs.filter((song) => song.kind === 'reimagined').length,
    generated: songs.filter((song) => song.kind === 'generated').length,
    albums: catalogAlbums.length,
    sunoPublished: sunoPublishedCount,
    sunoAlbums: sunoAlbums.length,
    videos: videos.length,
    shorts: videos.filter((video) => video.videoType === 'short').length,
    longFormVideos: videos.filter((video) => video.videoType === 'video').length,
    mp3Files: uniqueMp3Uploads.length,
    songsWithMp3: songs.filter((song) => song.downloads.length > 0).length,
  },
  electronic: { stats: electronicStats, runtime: electronicRuntime },
  suno: {
    style: sunoStyle,
    publishedCount: sunoPublishedCount,
    featuredReimaginingAlbums,
    albums: catalogSunoAlbums,
  },
  guides: { sunoPrompting: sunoPromptingGuide, musicTheory: musicTheoryGuide },
  songs,
  videos,
  albums: catalogAlbums,
  distributedReleases: catalogDistributedReleases,
  platforms,
};

/**
 * Search handling for video pages (P4.9). A video page is a thin view of a song
 * record, so it canonicalizes to the song page when the match is unambiguous:
 * the song lists this exact YouTube video as a source, or the title matches
 * exactly one song. Videos with no song, or with several equally good matches,
 * stay on the site as noindex pages and leave the sitemap.
 */
export const videoCanonicalSong = (video: CatalogVideo): CatalogSong | undefined => {
  const direct = video.songIds.flatMap((id) => songById.get(id) ?? []);
  const source = direct.find((song) => song.links.some((link) => link.url.includes(`v=${video.youtubeId}`)));
  if (source) return source;
  return direct.length === 1 ? direct[0] : undefined;
};

/**
 * How much a song page offers beyond a listing row, used for sitemap priority.
 * Counts only fields that carry real content: lyrics, an on-page player, a video,
 * artwork, album context, style tags, and links to other versions.
 */
export const songRichness = (song: CatalogSong): number => [
  Boolean(song.lyrics && song.lyrics.trim().length > 80),
  Boolean(song.embedUrl || song.links.some((link) => link.source === 'youtube' || link.source.startsWith('soundcloud'))),
  song.videoIds.length > 0,
  Boolean(song.imageUrl || song.imageLargeUrl),
  Boolean(song.album),
  Boolean(song.genres?.length),
  Boolean(song.originalTrackId || song.reimaginedTrackIds?.length),
  song.links.length > 1,
].filter(Boolean).length;
