import type { APIRoute } from 'astro';
import { publicCatalog } from '../data/catalog-model';
import { aiMusicPerspective, answeringAiMusicCritics, ethicsOfAiMusic } from '../data/editorial';
import { sampleMakers } from '../data/sample-makers';

export const GET: APIRoute = () => {
  const recent = publicCatalog.songs.filter((song) => song.createdAt).slice().sort((a, b) => Date.parse(b.createdAt!) - Date.parse(a.createdAt!)).slice(0, 12);
  const body = `# Alex Merced Music

> A public index of Alex Merced's acoustic archive, electronic productions, Suno songs, reimagined recordings, practical music theory and Suno prompting references.

Catalog updated: ${publicCatalog.updatedAt}
Catalog schema: ${publicCatalog.schemaVersion}
Songs: ${publicCatalog.counts.songs}
Public Suno generations: ${publicCatalog.counts.sunoPublished}
Public YouTube uploads: ${publicCatalog.counts.videos}
YouTube Shorts: ${publicCatalog.counts.shorts}
Full YouTube videos: ${publicCatalog.counts.longFormVideos}

## Primary pages

- [Home](${publicCatalog.site}/)
- [Explore songs](${publicCatalog.site}/songs/)
- [MP3 downloads](${publicCatalog.site}/downloads/)
- [Videos and Shorts](${publicCatalog.site}/videos/)
- [Acoustic archive](${publicCatalog.site}/acoustic/)
- [Electronic catalog](${publicCatalog.site}/electronic/)
- [Reimagined songs](${publicCatalog.site}/reimagined/)
${publicCatalog.suno.featuredReimaginingAlbums.map((album) => `- [${album.title}](${album.url})`).join('\n')}
- [Suno albums](${publicCatalog.site}/suno/)
- [Explore albums by theme](${publicCatalog.site}/album-themes/)
- [Suno Prompting Field Guide](${publicCatalog.site}/suno-prompting-guide/)
- [Music Theory for Songwriters and Producers](${publicCatalog.site}/music-theory/)
- [${sampleMakers.chords.title}](${sampleMakers.chords.pageUrl}): ${sampleMakers.chords.summary}
- [${sampleMakers.melody.title}](${sampleMakers.melody.pageUrl}): ${sampleMakers.melody.summary}
- [${sampleMakers.drum.title}](${sampleMakers.drum.pageUrl}): ${sampleMakers.drum.summary}
- [Bassline & Arpeggio Generator](${publicCatalog.site}/bass-arp-maker/): Turn 4- or 8-chord progressions into basslines or arpeggios with WAV, MP3 and MIDI export.
- [Suno Audio Seed Studio](${publicCatalog.site}/seed-studio/): Combine saved Drum loops, Chord progressions and Melodies into one stereo WAV, MP3 or MIDI seed.
- [Odd-Meter & Polyrhythm Click Track Maker](${publicCatalog.site}/meter-click-maker/): Additive meters and polyrhythm click tracks with WAV, MP3 and MIDI export.
- [Song Structure & Tempo Map Planner](${publicCatalog.site}/song-structure-planner/): Map sections, energy curves, timestamps, Suno arrangement prompts and DAW marker MIDI.
- [Ear Training & Interval Trainer](${publicCatalog.site}/ear-trainer/): Interactive Web Audio drills for intervals, chords, modes and progressions.
- [Guitar & Piano Chord Voicing Finder](${publicCatalog.site}/voicing-finder/): Reverse chord identifier on interactive piano and 6-string fretboard with MIDI export.
- [${ethicsOfAiMusic.title}](${publicCatalog.site}${ethicsOfAiMusic.path})
- [${answeringAiMusicCritics.title}](${publicCatalog.site}${answeringAiMusicCritics.path})
- [${aiMusicPerspective.title}](${aiMusicPerspective.url})
- [WebMCP guide](${publicCatalog.site}/webmcp/)

## Distributed releases

${publicCatalog.distributedReleases.map((release) => `- ${release.title}, ${release.released}: ${release.links.map((link) => `[${link.label}](${link.url})`).join(', ')}`).join('\n')}

## Machine-readable resources

- [Catalog summary](${publicCatalog.site}/catalog-summary.json)
- [Full versioned catalog](${publicCatalog.site}/catalog.json)
- [Catalog JSON Schema](${publicCatalog.site}/catalog.schema.json)
- [Lightweight song index](${publicCatalog.site}/song-index.json)
- [Lightweight video index](${publicCatalog.site}/video-index.json)
- [Full text catalog guide](${publicCatalog.site}/llms-full.txt)
- [RSS feed](${publicCatalog.site}/feed.xml)
- [JSON Feed](${publicCatalog.site}/feed.json)

## Official Suno albums

${publicCatalog.suno.albums.map((album) => `- [${album.name}](${album.pageUrl}): ${album.songCount} songs. ${album.description}`).join('\n')}

## Recent songs

${recent.map((song) => `- [${song.title}](${song.pageUrl})${song.createdAt ? `, ${song.createdAt.slice(0, 10)}` : ''}`).join('\n')}

## Browser agent tools

The site registers 34 global read-only WebMCP tools plus 13 interactive page-scoped tools on the music tool pages (Chord Progression Maker, Melody Sample Maker, Drum Sample Maker, Music Theory Workbench and Suno Prompting Workbench). Use music_overview for orientation, search_songs or list_songs for song discovery, list_videos and get_video for music video connections, get_suno_album for ordered album tracks, get_catalog_updates_since for polling, generate_chord_progression and build_chord_progression for chord workflows, the Suno prompting tools for creation guidance, and the music theory tools for scales, chords, progressions and harmonic palettes. Tool results return stable IDs and canonical URLs.
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
