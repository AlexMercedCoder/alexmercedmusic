/** Editorial listening routes through the Suno albums. Titles match the source catalog. */
export type AlbumTheme = {
  slug: string;
  title: string;
  description: string;
  albums: string[];
};

export const lyricalThemes: AlbumTheme[] = [
  {
    slug: 'exalting-the-strange', title: 'Exalting the Strange',
    description: 'Songs for people who see the world differently and want to keep it that way.',
    albums: ['Side B Is For You', 'Love, Player Two', 'More Alive In Difference', 'Permission To Be Perculiar', 'Blessedly Strange', 'A Frequency Of One', 'When The World Catches Up', 'Weird In The Wild', 'Strange Is Good', 'Of Course I’m Fabulous', 'Yes. I Am Weird.'],
  },
  {
    slug: 'complexities-of-love', title: 'The Complexities of Love',
    description: 'The joy of connection, the limits of what we can give and the ache of letting go.',
    albums: ['The Shape Of Staying', 'Let This Be Your Certainty', 'Not Enough of Me for Everyone', 'The Rush and The Rest', 'Teleport', 'The Great Responsibility Of Loving', 'The Dark Road of Hate', 'I Kept Yours Warm', 'What’s Left of Me to Give', 'Love In The Minutes Left', 'When The Old Names Fade', 'masakit bittersüß adios', 'My Screamo Album, cause I’m A Millennial', 'Never Enough Love', 'Cliche Love Songs, Why Not?', 'A Division Of Hearts', 'Scarred Heart Chronicles'],
  },
  {
    slug: 'world-of-kindness', title: 'A World of Kindness and Love',
    description: 'Empathy, forgiveness and the small choices that make room for other people.',
    albums: ['Love The Hate Away', 'The First Kind Thing', 'The Time We Have', 'Decay In Hate, Reborn In Love', 'One Act At A Time', 'Love Heals', 'Everyone Deserves Love', 'If No One Else, I Will', 'Warm.Happy.Loved', 'Chill, Beautiful And Positive', 'Manifesto of Love and Liberty', 'Make A Better World', 'You Are Good Enough', 'Songs For Love Over Hate', 'Forgivness, Empathy And Kindness', 'A Kinder World', 'Everyone Is Worth It', 'Songs Of Positivity'],
  },
  {
    slug: 'paths-change-acceptance', title: 'Paths, Change and Acceptance',
    description: 'Paths not taken, hard transitions and finding a way to live fully in the life you have.',
    albums: ['The Weight I Carry Quietly', 'Happiness Is Still Possible', 'The Life That Actually Happened', 'If This Is What’s Left', 'A Blip Worth Being', 'Gold In The Cracks', 'The Path Forward?', 'Every Ending In Motion', 'Still Becoming', 'Smile In The Wreckage', 'A Chorus of Almosts', 'Enough As It Is', 'After The Storm, Before The Answer', 'Believe In The Power Of You', 'Unleash The Beast Within', 'Parallel  Generations', 'Wild about The Possibilities', 'The Act Of Loving You And Your Life', 'I Like Me, I Really Like Me', 'Decision Points', 'Seeing The Path Walked, And Moving Forward', 'Acceptance of the Life Being Lived', 'The Lives Never Lived', 'In Another Life, In Another Song', 'Feeling Something', 'Soy Disrupter', 'The Power Within'],
  },
  {
    slug: 'technology-work-creativity', title: 'Technology, Work and Creativity',
    description: 'How tools reshape art, work and our sense of what makes us human.',
    albums: ['A Tool that Makes Sound', 'The Definitive Model', 'Signals From The Open Lakehouse', 'The Joys and Tragedies of AI Driven Work', 'Modern Day Anxieties', 'The Robot Apocalypse'],
  },
  {
    slug: 'society-power-peace', title: 'Society, Power and Peace',
    description: 'Songs about political division, economics, hatred and the human cost of war.',
    albums: ['Divided by Politics, United by Humanity', 'Economics In One Playlist', 'The Cost Of War In Peace, Life and Treasure', 'Less Debate, More Understanding'],
  },
  {
    slug: 'joy-wonder-everyday-life', title: 'Joy, Wonder and Everyday Life',
    description: 'Celebrations, ordinary pleasures, nostalgia and the surprise of being alive.',
    albums: ['Fourth Quarter Hallelujah', 'Wide-Awake Wonder', 'Open hands, Full Table', 'Big Nights', 'Food And Nostalgia'],
  },
  {
    slug: 'stories-metaphors', title: 'Stories and Metaphors',
    description: 'Characters, imagined journeys and familiar feelings seen through unfamiliar images.',
    albums: ['What Feeds The Garden', 'What The Floorboards Know', 'Where The Embers Land', 'The Last Local Signal', 'Nobody Owns The Downbeat', 'Unmaking Of Xibalba', 'Metaphor and Effect', 'Metaphor All Seasons', "Metaphor What It's Worth", 'Metaphor Than Meets the Eye', 'Metaphor Better Or Worse', 'Halums Adventure'],
  },
  {
    slug: 'alexs-introspection', title: 'Alex’s Introspection',
    description: 'Inner conflicts, hidden needs, self-judgment and the work of understanding yourself.',
    albums: ['When Fear Feels Like Remorse', 'The Mercy I Fail to Give', 'The Distance Between Me And Myself', 'The Unpunished Undoing', 'An Imp Called Named Pulse', 'Passenger In Chaos', 'The People V. Me', 'Who is Alex Merced?', 'The Smile I Keep', 'The Quiet Contradiction', 'Friendly Force of Havoc', 'What’s Fits In My Hands', 'Overdrawn In Good Faith', 'The Waiting Pattern', 'The Void I Call Home', 'The Search For The Missing Link', 'The Mirror Has A Pulse', 'The Crushing Weight of Dissapointing', 'The Search For Affirmation', 'The Heart Shaped Hole', 'Me, My Angels And My Demons', 'Me, My Angels And My Demons (Alternate Version)', 'Feelings, Hopes And Trauma Wrapped In Songs', 'Roller Coaster Of Mixed Emotions', 'Metaphors And Meta-Conflicts', 'Strength In Weakness, Weakness In Strength', 'The Seams Inside That Burst', 'Am I Good?', 'Deep Thoughts', 'A Fun Journey In My Mind', 'Sad Songs Of Catharsis', 'The Battle Best Fought Inside', 'The Damned Man Of Masks', 'Unsustainably Fragmented', 'Happiness Or Goodness', 'Lofi Thoughts', 'Stress and Calm', 'One-Way Alibi', 'Blast Radius of a Gentle Heart'],
  },
];

export const otherAlbumRoutes: AlbumTheme[] = [
  {
    slug: 'originals-reimaginings', title: 'Originals and Reimaginings',
    description: 'Hear earlier recordings beside new arrangements, or revisit favorite melodies in another sound.',
    albums: ['Revisiting', 'All My Favorites, But Acoustic', 'Electronic Originals And Reimaginations', 'Acoustic Originals And Reimaginations Vol.2', 'Acoustic Originals and AI Reimagination'],
  },
  {
    slug: 'sound-experiments', title: 'Sound Experiments',
    description: 'Albums built around unusual source material, genre changes and different ways to shape a song.',
    albums: ['More Sounds You May Consider Songs', 'Melodies, Sounds and Words', 'One More Minute', 'The Engine Roars', 'Experimentation With One Audio', 'What If Grindcore Was Catchy?', 'Una Luz Mas'],
  },
  {
    slug: 'eclectic-collections', title: 'Eclectic Collections',
    description: 'A place to roam when you want a mix of subjects, moods and musical ideas.',
    albums: ['Melody For Your Thoughts', 'Still Exploring Myself', 'Misplaced Temporally', 'Songs For Your Entertainment Vol. 3', 'Songs For Your Enjoyment Vol.2', 'Songs For Your Enjoyment Vol. 1', 'Soundtrack For A Long Drive', 'I’m Just Being Myself', 'Catchall Album for Emotional Songs', 'Ear Worms', 'The Greatest Generations'],
  },
];
