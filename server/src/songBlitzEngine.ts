import type {
  Player,
  SongBlitzChoice,
  SongBlitzPack,
  SongBlitzPlayerState,
  SongBlitzState,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

interface SongDef {
  id: string;
  title: string;
  artist: string;
  year: number;
  query: string;
  synthNotes: number[];
  genrePack?: 'pop' | 'japanese' | 'throwbacks' | 'edm';
  tier?: 'standard' | 'hard';
}

const SONG_LIBRARY: readonly SongDef[] = [
  { id: 'blinding-lights', title: 'Blinding Lights', artist: 'The Weeknd', year: 2019, query: 'Blinding Lights The Weeknd', synthNotes: [349, 349, 311, 349, 392, 261, 311] },
  { id: 'mr-brightside', title: 'Mr. Brightside', artist: 'The Killers', year: 2003, query: 'Mr Brightside The Killers', synthNotes: [554, 440, 370, 330, 554, 440, 370] },
  { id: 'uptown-funk', title: 'Uptown Funk', artist: 'Mark Ronson ft. Bruno Mars', year: 2014, query: 'Uptown Funk Mark Ronson Bruno Mars', synthNotes: [293, 349, 392, 349, 293, 261, 293] },
  { id: 'levitating', title: 'Levitating', artist: 'Dua Lipa', year: 2020, query: 'Levitating Dua Lipa', synthNotes: [493, 493, 440, 370, 330, 370, 440] },
  { id: 'cruel-summer', title: 'Cruel Summer', artist: 'Taylor Swift', year: 2019, query: 'Cruel Summer Taylor Swift', synthNotes: [440, 493, 554, 440, 370, 440, 493] },
  { id: 'take-on-me', title: 'Take On Me', artist: 'a-ha', year: 1985, query: 'Take On Me a-ha', synthNotes: [740, 740, 587, 493, 493, 659, 659] },
  { id: 'billie-jean', title: 'Billie Jean', artist: 'Michael Jackson', year: 1982, query: 'Billie Jean Michael Jackson', synthNotes: [370, 277, 330, 370, 330, 277, 247] },
  { id: 'bohemian-rhapsody', title: 'Bohemian Rhapsody', artist: 'Queen', year: 1975, query: 'Bohemian Rhapsody Queen', synthNotes: [466, 523, 587, 622, 587, 523, 466] },
  { id: 'seven-nation-army', title: 'Seven Nation Army', artist: 'The White Stripes', year: 2003, query: 'Seven Nation Army White Stripes', synthNotes: [330, 330, 392, 330, 293, 261, 247] },
  { id: 'humble', title: 'HUMBLE.', artist: 'Kendrick Lamar', year: 2017, query: 'HUMBLE Kendrick Lamar', synthNotes: [311, 311, 311, 330, 311, 247, 311] },
  { id: 'not-like-us', title: 'Not Like Us', artist: 'Kendrick Lamar', year: 2024, query: 'Not Like Us Kendrick Lamar', synthNotes: [440, 523, 493, 440, 392, 440, 523] },
  { id: 'espresso', title: 'Espresso', artist: 'Sabrina Carpenter', year: 2024, query: 'Espresso Sabrina Carpenter', synthNotes: [523, 493, 440, 392, 440, 523, 587] },
  { id: 'as-it-was', title: 'As It Was', artist: 'Harry Styles', year: 2022, query: 'As It Was Harry Styles', synthNotes: [554, 493, 440, 370, 440, 493, 554] },
  { id: 'starboy', title: 'Starboy', artist: 'The Weeknd ft. Daft Punk', year: 2016, query: 'Starboy The Weeknd', synthNotes: [440, 392, 349, 330, 349, 392, 440] },
  { id: 'poker-face', title: 'Poker Face', artist: 'Lady Gaga', year: 2008, query: 'Poker Face Lady Gaga', synthNotes: [415, 415, 370, 330, 415, 415, 493] },
  { id: 'party-in-the-usa', title: 'Party in the U.S.A.', artist: 'Miley Cyrus', year: 2009, query: 'Party in the USA Miley Cyrus', synthNotes: [370, 440, 493, 554, 493, 440, 370] },
  { id: 'hotline-bling', title: 'Hotline Bling', artist: 'Drake', year: 2015, query: 'Hotline Bling Drake', synthNotes: [349, 392, 440, 392, 349, 293, 349] },
  { id: 'sicko-mode', title: 'SICKO MODE', artist: 'Travis Scott', year: 2018, query: 'SICKO MODE Travis Scott', synthNotes: [261, 311, 349, 392, 349, 311, 261] },
  { id: 'hey-ya', title: 'Hey Ya!', artist: 'Outkast', year: 2003, query: 'Hey Ya Outkast', synthNotes: [392, 440, 493, 587, 493, 440, 392] },
  { id: 'dancing-queen', title: 'Dancing Queen', artist: 'ABBA', year: 1976, query: 'Dancing Queen ABBA', synthNotes: [554, 493, 440, 493, 554, 659, 554] },
  { id: 'smells-like-teen-spirit', title: 'Smells Like Teen Spirit', artist: 'Nirvana', year: 1991, query: 'Smells Like Teen Spirit Nirvana', synthNotes: [349, 466, 415, 554, 349, 466, 415] },
  { id: 'flowers', title: 'Flowers', artist: 'Miley Cyrus', year: 2023, query: 'Flowers Miley Cyrus', synthNotes: [440, 493, 523, 587, 523, 493, 440] },
  { id: 'shape-of-you', title: 'Shape of You', artist: 'Ed Sheeran', year: 2017, query: 'Shape of You Ed Sheeran', synthNotes: [554, 659, 554, 554, 659, 554, 554] },
  { id: 'crazy-in-love', title: 'Crazy in Love', artist: 'Beyoncé', year: 2003, query: 'Crazy in Love Beyonce', synthNotes: [587, 523, 587, 659, 587, 523, 440] },
  // ---- City Pop, J-Pop & Anime Hits ----
  { id: 'plastic-love', title: 'Plastic Love', artist: 'Mariya Takeuchi', year: 1984, query: 'Plastic Love Mariya Takeuchi', synthNotes: [440, 523, 587, 659, 587, 523, 440] },
  { id: 'stay-with-me', title: 'Mayonaka no Door / Stay With Me', artist: 'Miki Matsubara', year: 1979, query: 'Stay With Me Miki Matsubara', synthNotes: [493, 554, 659, 740, 659, 554, 493] },
  { id: 'ride-on-time', title: 'Ride on Time', artist: 'Tatsuro Yamashita', year: 1980, query: 'Ride on Time Tatsuro Yamashita', synthNotes: [392, 440, 493, 587, 493, 440, 392] },
  { id: 'remember-summer-days', title: 'Remember Summer Days', artist: 'Anri', year: 1983, query: 'Remember Summer Days Anri', synthNotes: [523, 587, 659, 784, 659, 587, 523] },
  { id: 'fly-day-chinatown', title: 'Fly-Day Chinatown', artist: 'Yasuha', year: 1981, query: 'Fly-Day Chinatown Yasuha', synthNotes: [440, 493, 523, 659, 587, 523, 493] },
  { id: 'midnight-pretenders', title: 'Midnight Pretenders', artist: 'Tomoko Aran', year: 1983, query: 'Midnight Pretenders Tomoko Aran', synthNotes: [349, 440, 523, 587, 523, 440, 349] },
  { id: 'yoru-ni-kakeru', title: 'Yoru ni Kakeru (Into The Night)', artist: 'YOASOBI', year: 2019, query: 'Yoru ni Kakeru YOASOBI', synthNotes: [587, 659, 740, 784, 740, 659, 587] },
  { id: 'idol-yoasobi', title: 'Idol (アイドル)', artist: 'YOASOBI', year: 2023, query: 'Idol YOASOBI', synthNotes: [659, 659, 784, 659, 587, 523, 587] },
  { id: 'shinunoga-e-wa', title: 'Shinunoga E-Wa', artist: 'Fujii Kaze', year: 2020, query: 'Shinunoga E-Wa Fujii Kaze', synthNotes: [370, 440, 493, 554, 493, 440, 370] },
  { id: 'matsuri-fujii', title: 'Matsuri', artist: 'Fujii Kaze', year: 2022, query: 'Matsuri Fujii Kaze', synthNotes: [440, 493, 587, 659, 587, 493, 440] },
  { id: 'pretender', title: 'Pretender', artist: 'Official HIGE DANdism', year: 2019, query: 'Pretender Official HIGE DANdism', synthNotes: [415, 493, 554, 622, 554, 493, 415] },
  { id: 'lemon-yonezu', title: 'Lemon', artist: 'Kenshi Yonezu', year: 2018, query: 'Lemon Kenshi Yonezu', synthNotes: [493, 554, 622, 659, 622, 554, 493] },
  { id: 'kick-back', title: 'KICK BACK', artist: 'Kenshi Yonezu', year: 2022, query: 'KICK BACK Kenshi Yonezu', synthNotes: [330, 392, 440, 493, 440, 392, 330] },
  { id: 'bling-bang-bang-born', title: 'Bling-Bang-Bang-Born', artist: 'Creepy Nuts', year: 2024, query: 'Bling-Bang-Bang-Born Creepy Nuts', synthNotes: [523, 523, 622, 523, 466, 523, 622] },
  { id: 'otonoke', title: 'Otonoke', artist: 'Creepy Nuts', year: 2024, query: 'Otonoke Creepy Nuts', synthNotes: [392, 466, 523, 587, 523, 466, 392] },
  { id: 'usseewa', title: 'Usseewa', artist: 'Ado', year: 2020, query: 'Usseewa Ado', synthNotes: [466, 523, 554, 622, 554, 523, 466] },
  { id: 'gurenge', title: 'Gurenge', artist: 'LiSA', year: 2019, query: 'Gurenge LiSA', synthNotes: [330, 370, 392, 493, 440, 392, 370] },
  { id: 'unravel', title: 'unravel', artist: 'TK from Ling tosite sigure', year: 2014, query: 'unravel TK Ling tosite sigure', synthNotes: [587, 659, 587, 523, 466, 440, 466] },
  { id: 'cruel-angels-thesis', title: "A Cruel Angel's Thesis", artist: 'Yoko Takahashi', year: 1995, query: 'Cruel Angels Thesis Yoko Takahashi', synthNotes: [523, 622, 698, 622, 698, 698, 784] },
  { id: 'kaikai-kitan', title: 'Kaikai Kitan', artist: 'Eve', year: 2020, query: 'Kaikai Kitan Eve', synthNotes: [392, 440, 466, 523, 466, 440, 392] },
  { id: 'first-love-utada', title: 'First Love', artist: 'Hikaru Utada', year: 1999, query: 'First Love Hikaru Utada', synthNotes: [523, 587, 659, 587, 523, 440, 493] },
  { id: 'automatic-utada', title: 'Automatic', artist: 'Hikaru Utada', year: 1998, query: 'Automatic Hikaru Utada', synthNotes: [440, 493, 554, 659, 554, 493, 440] },
  { id: 'specialz', title: 'SPECIALZ', artist: 'King Gnu', year: 2023, query: 'SPECIALZ King Gnu', synthNotes: [311, 349, 392, 466, 392, 349, 311] },
  { id: 'koi-hoshino', title: 'Koi', artist: 'Gen Hoshino', year: 2016, query: 'Koi Gen Hoshino', synthNotes: [440, 493, 554, 587, 659, 587, 554] },
  { id: 'night-dancer', title: 'NIGHT DANCER', artist: 'imase', year: 2022, query: 'NIGHT DANCER imase', synthNotes: [493, 554, 622, 740, 622, 554, 493] },
  // ---- 70s & 80s Soul, Funk, Disco & New Wave ----
  { id: 'dreams-fleetwood', title: 'Dreams', artist: 'Fleetwood Mac', year: 1977, query: 'Dreams Fleetwood Mac', synthNotes: [440, 493, 523, 493, 440, 392, 440], genrePack: 'throwbacks' },
  { id: 'the-chain', title: 'The Chain', artist: 'Fleetwood Mac', year: 1977, query: 'The Chain Fleetwood Mac', synthNotes: [220, 220, 247, 261, 247, 220, 196], genrePack: 'throwbacks' },
  { id: 'come-and-get-your-love', title: 'Come and Get Your Love', artist: 'Redbone', year: 1974, query: 'Come and Get Your Love Redbone', synthNotes: [392, 440, 493, 523, 493, 440, 392], genrePack: 'throwbacks' },
  { id: 'superstition', title: 'Superstition', artist: 'Stevie Wonder', year: 1972, query: 'Superstition Stevie Wonder', synthNotes: [311, 370, 415, 370, 311, 277, 311], genrePack: 'throwbacks' },
  { id: 'lovely-day', title: 'Lovely Day', artist: 'Bill Withers', year: 1977, query: 'Lovely Day Bill Withers', synthNotes: [330, 370, 415, 493, 415, 370, 330], genrePack: 'throwbacks' },
  { id: 'lets-groove', title: "Let's Groove", artist: 'Earth, Wind & Fire', year: 1981, query: 'Lets Groove Earth Wind Fire', synthNotes: [493, 440, 392, 370, 330, 392, 493], genrePack: 'throwbacks' },
  { id: 'rasputin', title: 'Rasputin', artist: 'Boney M.', year: 1978, query: 'Rasputin Boney M', synthNotes: [493, 493, 554, 587, 554, 493, 440], genrePack: 'throwbacks' },
  { id: 'psycho-killer', title: 'Psycho Killer', artist: 'Talking Heads', year: 1977, query: 'Psycho Killer Talking Heads', synthNotes: [220, 220, 220, 220, 196, 220, 261], genrePack: 'throwbacks' },
  { id: 'blue-monday', title: 'Blue Monday', artist: 'New Order', year: 1983, query: 'Blue Monday New Order', synthNotes: [293, 293, 261, 293, 349, 330, 293], genrePack: 'throwbacks' },
  { id: 'everybody-wants-to-rule', title: 'Everybody Wants to Rule the World', artist: 'Tears for Fears', year: 1985, query: 'Everybody Wants to Rule the World Tears for Fears', synthNotes: [587, 554, 493, 440, 493, 554, 587], genrePack: 'throwbacks' },
  { id: 'just-like-heaven', title: 'Just Like Heaven', artist: 'The Cure', year: 1987, query: 'Just Like Heaven The Cure', synthNotes: [440, 493, 554, 587, 554, 493, 440], genrePack: 'throwbacks' },
  { id: 'virtual-insanity', title: 'Virtual Insanity', artist: 'Jamiroquai', year: 1996, query: 'Virtual Insanity Jamiroquai', synthNotes: [311, 370, 415, 466, 415, 370, 311], genrePack: 'throwbacks' },
  // ---- 90s R&B, Hip-Hop & Neo-Soul ----
  { id: 'no-scrubs', title: 'No Scrubs', artist: 'TLC', year: 1999, query: 'No Scrubs TLC', synthNotes: [370, 440, 493, 440, 370, 330, 370], genrePack: 'throwbacks' },
  { id: 'return-of-the-mack', title: 'Return of the Mack', artist: 'Mark Morrison', year: 1996, query: 'Return of the Mack Mark Morrison', synthNotes: [349, 440, 523, 493, 440, 392, 349], genrePack: 'throwbacks' },
  { id: 'pony-ginuwine', title: 'Pony', artist: 'Ginuwine', year: 1996, query: 'Pony Ginuwine', synthNotes: [247, 293, 330, 293, 247, 220, 247], genrePack: 'throwbacks' },
  { id: 'ms-jackson', title: 'Ms. Jackson', artist: 'Outkast', year: 2000, query: 'Ms Jackson Outkast', synthNotes: [392, 440, 493, 440, 392, 330, 392], genrePack: 'throwbacks' },
  { id: '93-til-infinity', title: "93 'Til Infinity", artist: 'Souls of Mischief', year: 1993, query: '93 Til Infinity Souls of Mischief', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'throwbacks' },
  { id: 'electric-relaxation', title: 'Electric Relaxation', artist: 'A Tribe Called Quest', year: 1993, query: 'Electric Relaxation A Tribe Called Quest', synthNotes: [311, 349, 392, 466, 392, 349, 311], genrePack: 'throwbacks' },
  { id: 'cream-wu-tang', title: 'C.R.E.A.M.', artist: 'Wu-Tang Clan', year: 1993, query: 'CREAM Wu-Tang Clan', synthNotes: [261, 311, 349, 392, 349, 311, 261], genrePack: 'throwbacks' },
  { id: 'doo-wop-lauryn', title: 'Doo Wop (That Thing)', artist: 'Ms. Lauryn Hill', year: 1998, query: 'Doo Wop That Thing Lauryn Hill', synthNotes: [349, 392, 440, 523, 440, 392, 349], genrePack: 'throwbacks' },
  { id: 'say-my-name', title: 'Say My Name', artist: "Destiny's Child", year: 1999, query: 'Say My Name Destinys Child', synthNotes: [466, 415, 392, 349, 392, 415, 466], genrePack: 'throwbacks' },
  { id: 'redbone-gambino', title: 'Redbone', artist: 'Childish Gambino', year: 2016, query: 'Redbone Childish Gambino', synthNotes: [330, 392, 440, 493, 554, 493, 440], genrePack: 'throwbacks' },
  // ---- 90s & 2000s Alt-Rock, Pop-Punk & Indie ----
  { id: '1979-smashing', title: '1979', artist: 'The Smashing Pumpkins', year: 1995, query: '1979 Smashing Pumpkins', synthNotes: [311, 392, 466, 523, 466, 392, 311], genrePack: 'throwbacks' },
  { id: 'everlong', title: 'Everlong', artist: 'Foo Fighters', year: 1997, query: 'Everlong Foo Fighters', synthNotes: [293, 370, 440, 493, 440, 370, 293], genrePack: 'throwbacks' },
  { id: 'semi-charmed-life', title: 'Semi-Charmed Life', artist: 'Third Eye Blind', year: 1997, query: 'Semi-Charmed Life Third Eye Blind', synthNotes: [392, 440, 493, 587, 493, 440, 392], genrePack: 'throwbacks' },
  { id: 'creep-radiohead', title: 'Creep', artist: 'Radiohead', year: 1992, query: 'Creep Radiohead', synthNotes: [392, 493, 587, 523, 493, 440, 392], genrePack: 'throwbacks' },
  { id: 'feel-good-inc', title: 'Feel Good Inc.', artist: 'Gorillaz', year: 2005, query: 'Feel Good Inc Gorillaz', synthNotes: [311, 349, 370, 466, 415, 370, 311], genrePack: 'throwbacks' },
  { id: 'kids-mgmt', title: 'Kids', artist: 'MGMT', year: 2007, query: 'Kids MGMT', synthNotes: [370, 415, 493, 554, 622, 554, 493], genrePack: 'throwbacks' },
  { id: 'electric-feel', title: 'Electric Feel', artist: 'MGMT', year: 2007, query: 'Electric Feel MGMT', synthNotes: [349, 440, 493, 523, 493, 440, 392], genrePack: 'throwbacks' },
  { id: 'reptilia', title: 'Reptilia', artist: 'The Strokes', year: 2003, query: 'Reptilia The Strokes', synthNotes: [493, 554, 587, 659, 587, 554, 493], genrePack: 'throwbacks' },
  { id: 'fluorescent-adolescent', title: 'Fluorescent Adolescent', artist: 'Arctic Monkeys', year: 2007, query: 'Fluorescent Adolescent Arctic Monkeys', synthNotes: [440, 493, 554, 493, 440, 370, 330], genrePack: 'throwbacks' },
  { id: 'misery-business', title: 'Misery Business', artist: 'Paramore', year: 2007, query: 'Misery Business Paramore', synthNotes: [349, 415, 466, 523, 466, 415, 349], genrePack: 'throwbacks' },
  { id: 'sugar-were-goin-down', title: "Sugar, We're Goin Down", artist: 'Fall Out Boy', year: 2005, query: 'Sugar Were Goin Down Fall Out Boy', synthNotes: [293, 370, 440, 370, 293, 247, 293], genrePack: 'throwbacks' },
  { id: 'float-on', title: 'Float On', artist: 'Modest Mouse', year: 2004, query: 'Float On Modest Mouse', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'throwbacks' },
  { id: '1901-phoenix', title: '1901', artist: 'Phoenix', year: 2009, query: '1901 Phoenix', synthNotes: [523, 587, 659, 523, 587, 659, 784], genrePack: 'throwbacks' },
  // ---- French House, Electronic, Indie Pop & Chill ----
  { id: 'one-more-time', title: 'One More Time', artist: 'Daft Punk', year: 2000, query: 'One More Time Daft Punk', synthNotes: [587, 554, 493, 440, 493, 554, 587], genrePack: 'throwbacks' },
  { id: 'digital-love', title: 'Digital Love', artist: 'Daft Punk', year: 2001, query: 'Digital Love Daft Punk', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'throwbacks' },
  { id: 'get-lucky', title: 'Get Lucky', artist: 'Daft Punk ft. Pharrell Williams', year: 2013, query: 'Get Lucky Daft Punk Pharrell', synthNotes: [493, 554, 587, 659, 587, 554, 493], genrePack: 'throwbacks' },
  { id: 'music-sounds-better', title: 'Music Sounds Better With You', artist: 'Stardust', year: 1998, query: 'Music Sounds Better With You Stardust', synthNotes: [440, 523, 587, 659, 587, 523, 440], genrePack: 'throwbacks' },
  { id: 'lady-modjo', title: 'Lady (Hear Me Tonight)', artist: 'Modjo', year: 2000, query: 'Lady Hear Me Tonight Modjo', synthNotes: [392, 466, 523, 587, 523, 466, 392], genrePack: 'throwbacks' },
  { id: 'midnight-city', title: 'Midnight City', artist: 'M83', year: 2011, query: 'Midnight City M83', synthNotes: [554, 493, 415, 370, 493, 415, 370], genrePack: 'throwbacks' },
  { id: 'latch-disclosure', title: 'Latch', artist: 'Disclosure ft. Sam Smith', year: 2012, query: 'Latch Disclosure Sam Smith', synthNotes: [415, 493, 554, 622, 554, 493, 415], genrePack: 'throwbacks' },
  { id: 'less-i-know-the-better', title: 'The Less I Know the Better', artist: 'Tame Impala', year: 2015, query: 'The Less I Know the Better Tame Impala', synthNotes: [330, 370, 415, 493, 415, 370, 330], genrePack: 'throwbacks' },
  { id: 'pink-and-white', title: 'Pink + White', artist: 'Frank Ocean', year: 2016, query: 'Pink White Frank Ocean', synthNotes: [440, 493, 554, 659, 622, 554, 493], genrePack: 'throwbacks' },
  { id: 'see-you-again-tyler', title: 'See You Again', artist: 'Tyler, the Creator ft. Kali Uchis', year: 2017, query: 'See You Again Tyler the Creator Kali Uchis', synthNotes: [370, 415, 493, 554, 493, 415, 370], genrePack: 'throwbacks' },
  // ---- 2000s–2010s Hip-Hop, Club & Pop Throwbacks ----
  { id: 'flashing-lights', title: 'Flashing Lights', artist: 'Kanye West', year: 2007, query: 'Flashing Lights Kanye West', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'throwbacks' },
  { id: 'pursuit-of-happiness', title: 'Pursuit of Happiness', artist: 'Kid Cudi', year: 2009, query: 'Pursuit of Happiness Kid Cudi', synthNotes: [392, 440, 523, 587, 523, 440, 392], genrePack: 'throwbacks' },
  { id: 'promiscuous', title: 'Promiscuous', artist: 'Nelly Furtado ft. Timbaland', year: 2006, query: 'Promiscuous Nelly Furtado Timbaland', synthNotes: [466, 523, 587, 523, 466, 415, 466], genrePack: 'throwbacks' },
  { id: 'toxic-britney', title: 'Toxic', artist: 'Britney Spears', year: 2003, query: 'Toxic Britney Spears', synthNotes: [523, 622, 587, 523, 622, 587, 698], genrePack: 'throwbacks' },
  { id: 'yeah-usher', title: 'Yeah!', artist: 'Usher ft. Lil Jon & Ludacris', year: 2004, query: 'Yeah Usher Lil Jon', synthNotes: [392, 466, 523, 466, 392, 349, 392], genrePack: 'throwbacks' },
  { id: 'tongue-tied', title: 'Tongue Tied', artist: 'Grouplove', year: 2011, query: 'Tongue Tied Grouplove', synthNotes: [466, 523, 587, 698, 587, 523, 466], genrePack: 'throwbacks' },
  // ---- EDM Anthems & Melodic Electronic (20 Standard) ----
  { id: 'levels-avicii', title: 'Levels', artist: 'Avicii', year: 2011, query: 'Levels Avicii', synthNotes: [554, 493, 440, 415, 370, 415, 440], genrePack: 'edm', tier: 'standard' },
  { id: 'clarity-zedd', title: 'Clarity', artist: 'Zedd ft. Foxes', year: 2012, query: 'Clarity Zedd Foxes', synthNotes: [415, 466, 523, 587, 523, 466, 415], genrePack: 'edm', tier: 'standard' },
  { id: 'shelter-porter-madeon', title: 'Shelter', artist: 'Porter Robinson & Madeon', year: 2016, query: 'Shelter Porter Robinson Madeon', synthNotes: [523, 587, 659, 784, 659, 587, 523], genrePack: 'edm', tier: 'standard' },
  { id: 'sad-machine', title: 'Sad Machine', artist: 'Porter Robinson', year: 2014, query: 'Sad Machine Porter Robinson', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'edm', tier: 'standard' },
  { id: 'strobe-deadmau5', title: 'Strobe', artist: 'deadmau5', year: 2009, query: 'Strobe deadmau5', synthNotes: [370, 415, 493, 554, 493, 415, 370], genrePack: 'edm', tier: 'standard' },
  { id: 'ghosts-n-stuff', title: "Ghosts 'n' Stuff", artist: 'deadmau5 ft. Rob Swire', year: 2008, query: 'Ghosts n Stuff deadmau5', synthNotes: [466, 466, 523, 466, 415, 392, 349], genrePack: 'edm', tier: 'standard' },
  { id: 'summer-calvin-harris', title: 'Summer', artist: 'Calvin Harris', year: 2014, query: 'Summer Calvin Harris', synthNotes: [392, 440, 493, 587, 493, 440, 392], genrePack: 'edm', tier: 'standard' },
  { id: 'feel-so-close', title: 'Feel So Close', artist: 'Calvin Harris', year: 2011, query: 'Feel So Close Calvin Harris', synthNotes: [392, 493, 587, 523, 493, 440, 392], genrePack: 'edm', tier: 'standard' },
  { id: 'dont-you-worry-child', title: "Don't You Worry Child", artist: 'Swedish House Mafia', year: 2012, query: 'Dont You Worry Child Swedish House Mafia', synthNotes: [493, 554, 587, 659, 587, 554, 493], genrePack: 'edm', tier: 'standard' },
  { id: 'animals-garrix', title: 'Animals', artist: 'Martin Garrix', year: 2013, query: 'Animals Martin Garrix', synthNotes: [349, 440, 349, 523, 349, 493, 440], genrePack: 'edm', tier: 'standard' },
  { id: 'scary-monsters-skrillex', title: 'Scary Monsters and Nice Sprites', artist: 'Skrillex', year: 2010, query: 'Scary Monsters and Nice Sprites Skrillex', synthNotes: [523, 659, 587, 523, 440, 523, 659], genrePack: 'edm', tier: 'standard' },
  { id: 'never-be-like-you', title: 'Never Be Like You', artist: 'Flume ft. Kai', year: 2016, query: 'Never Be Like You Flume Kai', synthNotes: [392, 440, 523, 587, 523, 440, 392], genrePack: 'edm', tier: 'standard' },
  { id: 'firestone-kygo', title: 'Firestone', artist: 'Kygo ft. Conrad Sewell', year: 2014, query: 'Firestone Kygo', synthNotes: [493, 554, 587, 659, 587, 554, 493], genrePack: 'edm', tier: 'standard' },
  { id: 'losing-it-fisher', title: 'Losing It', artist: 'FISHER', year: 2018, query: 'Losing It FISHER', synthNotes: [293, 293, 311, 293, 261, 293, 293], genrePack: 'edm', tier: 'standard' },
  { id: 'nanana-peggy-gou', title: '(It Goes Like) Nanana', artist: 'Peggy Gou', year: 2023, query: 'It Goes Like Nanana Peggy Gou', synthNotes: [440, 493, 554, 493, 440, 370, 440], genrePack: 'edm', tier: 'standard' },
  { id: 'innerbloom', title: 'Innerbloom', artist: 'RÜFÜS DU SOL', year: 2015, query: 'Innerbloom RUFUS DU SOL', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'edm', tier: 'standard' },
  { id: 'say-my-name-odesza', title: 'Say My Name', artist: 'ODESZA ft. Zyra', year: 2014, query: 'Say My Name ODESZA Zyra', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'edm', tier: 'standard' },
  { id: 'fractures-illenium', title: 'Fractures', artist: 'ILLENIUM ft. Nevve', year: 2017, query: 'Fractures ILLENIUM Nevve', synthNotes: [440, 523, 587, 659, 587, 523, 440], genrePack: 'edm', tier: 'standard' },
  { id: 'delilah-fred-again', title: 'Delilah (pull me out of this)', artist: 'Fred again..', year: 2022, query: 'Delilah pull me out of this Fred again', synthNotes: [466, 523, 587, 622, 587, 523, 466], genrePack: 'edm', tier: 'standard' },
  { id: 'titanium-guetta', title: 'Titanium', artist: 'David Guetta ft. Sia', year: 2011, query: 'Titanium David Guetta Sia', synthNotes: [311, 392, 466, 523, 466, 392, 311], genrePack: 'edm', tier: 'standard' },
  // ---- Deeper / Harder EDM, House, UKG, DnB & Electronic (20 Hard) ----
  { id: 'glue-bicep', title: 'Glue', artist: 'Bicep', year: 2017, query: 'Glue Bicep', synthNotes: [349, 415, 466, 523, 466, 415, 349], genrePack: 'edm', tier: 'hard' },
  { id: 'opus-eric-prydz', title: 'Opus', artist: 'Eric Prydz', year: 2015, query: 'Opus Eric Prydz', synthNotes: [370, 440, 493, 554, 659, 554, 493], genrePack: 'edm', tier: 'hard' },
  { id: 'call-on-me-prydz', title: 'Call on Me', artist: 'Eric Prydz', year: 2004, query: 'Call on Me Eric Prydz', synthNotes: [493, 554, 622, 659, 622, 554, 493], genrePack: 'edm', tier: 'hard' },
  { id: 'baddadan', title: 'Baddadan', artist: 'Chase & Status & Bou', year: 2023, query: 'Baddadan Chase and Status Bou', synthNotes: [247, 261, 247, 293, 261, 247, 220], genrePack: 'edm', tier: 'hard' },
  { id: 'watercolour-pendulum', title: 'Watercolour', artist: 'Pendulum', year: 2010, query: 'Watercolour Pendulum', synthNotes: [440, 523, 587, 659, 784, 659, 587], genrePack: 'edm', tier: 'hard' },
  { id: 'gosh-jamie-xx', title: 'Gosh', artist: 'Jamie xx', year: 2015, query: 'Gosh Jamie xx', synthNotes: [311, 349, 392, 466, 392, 349, 311], genrePack: 'edm', tier: 'hard' },
  { id: 'loud-places-jamie-xx', title: 'Loud Places', artist: 'Jamie xx ft. Romy', year: 2015, query: 'Loud Places Jamie xx Romy', synthNotes: [440, 493, 523, 587, 523, 493, 440], genrePack: 'edm', tier: 'hard' },
  { id: '10-percent-kaytranada', title: '10%', artist: 'KAYTRANADA ft. Kali Uchis', year: 2019, query: '10 percent KAYTRANADA Kali Uchis', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'edm', tier: 'hard' },
  { id: 'lite-spots-kaytranada', title: 'LITE SPOTS', artist: 'KAYTRANADA', year: 2016, query: 'LITE SPOTS KAYTRANADA', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'edm', tier: 'hard' },
  { id: 'marea-fred-again', title: "Marea (We've Lost Dancing)", artist: 'Fred again.. & The Blessed Madonna', year: 2021, query: 'Marea Weve Lost Dancing Fred again', synthNotes: [349, 392, 440, 523, 440, 392, 349], genrePack: 'edm', tier: 'hard' },
  { id: 'rumble-skrillex-fred', title: 'Rumble', artist: 'Skrillex, Fred again.. & Flowdan', year: 2023, query: 'Rumble Skrillex Fred again Flowdan', synthNotes: [220, 233, 220, 261, 220, 196, 220], genrePack: 'edm', tier: 'hard' },
  { id: 'language-porter', title: 'Language', artist: 'Porter Robinson', year: 2012, query: 'Language Porter Robinson', synthNotes: [523, 587, 659, 784, 880, 784, 659], genrePack: 'edm', tier: 'hard' },
  { id: 'you-and-me-flume', title: 'You & Me (Flume Remix)', artist: 'Disclosure & Flume', year: 2013, query: 'You and Me Flume Remix Disclosure', synthNotes: [392, 466, 523, 587, 523, 466, 392], genrePack: 'edm', tier: 'hard' },
  { id: 'sun-models-odesza', title: 'Sun Models', artist: 'ODESZA ft. Madelyn Grant', year: 2014, query: 'Sun Models ODESZA', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'edm', tier: 'hard' },
  { id: 'good-things-fall-apart', title: 'Good Things Fall Apart', artist: 'ILLENIUM & Jon Bellion', year: 2019, query: 'Good Things Fall Apart ILLENIUM Jon Bellion', synthNotes: [493, 554, 587, 659, 587, 554, 493], genrePack: 'edm', tier: 'hard' },
  { id: 'baby-again-fred-skrillex', title: 'Baby Again..', artist: 'Fred again.., Skrillex & Four Tet', year: 2023, query: 'Baby Again Fred again Skrillex Four Tet', synthNotes: [293, 330, 349, 440, 349, 330, 293], genrePack: 'edm', tier: 'hard' },
  { id: 'holdin-on-flume', title: 'Holdin On', artist: 'Flume', year: 2012, query: 'Holdin On Flume', synthNotes: [349, 440, 493, 523, 493, 440, 349], genrePack: 'edm', tier: 'hard' },
  { id: 'genesis-justice', title: 'Genesis', artist: 'Justice', year: 2007, query: 'Genesis Justice', synthNotes: [261, 311, 349, 392, 349, 311, 261], genrePack: 'edm', tier: 'hard' },
  { id: 'dance-justice', title: 'D.A.N.C.E.', artist: 'Justice', year: 2007, query: 'DANCE Justice', synthNotes: [440, 523, 587, 523, 440, 392, 440], genrePack: 'edm', tier: 'hard' },
  { id: 'veridis-quo-daft', title: 'Veridis Quo', artist: 'Daft Punk', year: 2001, query: 'Veridis Quo Daft Punk', synthNotes: [392, 440, 493, 523, 587, 523, 493], genrePack: 'edm', tier: 'hard' },
  // ---- Olivia Dean & Warm Neo-Soul / Modern R&B (15) ----
  { id: 'dive-olivia-dean', title: 'Dive', artist: 'Olivia Dean', year: 2023, query: 'Dive Olivia Dean', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'pop', tier: 'standard' },
  { id: 'hardest-part-olivia-dean', title: 'The Hardest Part', artist: 'Olivia Dean', year: 2023, query: 'The Hardest Part Olivia Dean', synthNotes: [392, 440, 493, 587, 493, 440, 392], genrePack: 'pop', tier: 'standard' },
  { id: 'nice-to-each-other-olivia', title: 'Nice to Each Other', artist: 'Olivia Dean', year: 2025, query: 'Nice to Each Other Olivia Dean', synthNotes: [349, 440, 493, 523, 493, 440, 349], genrePack: 'pop', tier: 'hard' },
  { id: 'ufo-olivia-dean', title: 'UFO', artist: 'Olivia Dean', year: 2023, query: 'UFO Olivia Dean', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'pop', tier: 'hard' },
  { id: 'best-part-daniel-caesar', title: 'Best Part', artist: 'Daniel Caesar ft. H.E.R.', year: 2017, query: 'Best Part Daniel Caesar HER', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'pop', tier: 'standard' },
  { id: 'get-you-daniel-caesar', title: 'Get You', artist: 'Daniel Caesar ft. Kali Uchis', year: 2016, query: 'Get You Daniel Caesar Kali Uchis', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'pop', tier: 'standard' },
  { id: 'bad-habit-steve-lacy', title: 'Bad Habit', artist: 'Steve Lacy', year: 2022, query: 'Bad Habit Steve Lacy', synthNotes: [415, 466, 523, 587, 523, 466, 415], genrePack: 'pop', tier: 'standard' },
  { id: 'dark-red-steve-lacy', title: 'Dark Red', artist: 'Steve Lacy', year: 2017, query: 'Dark Red Steve Lacy', synthNotes: [370, 415, 493, 554, 493, 415, 370], genrePack: 'pop', tier: 'standard' },
  { id: 'come-down-anderson-paak', title: 'Come Down', artist: 'Anderson .Paak', year: 2016, query: 'Come Down Anderson Paak', synthNotes: [293, 349, 392, 440, 392, 349, 293], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'blue-lights-jorja-smith', title: 'Blue Lights', artist: 'Jorja Smith', year: 2016, query: 'Blue Lights Jorja Smith', synthNotes: [311, 349, 392, 466, 392, 349, 311], genrePack: 'pop', tier: 'hard' },
  { id: 'i-want-you-around-snoh', title: 'I Want You Around', artist: 'Snoh Aalegra', year: 2019, query: 'I Want You Around Snoh Aalegra', synthNotes: [349, 415, 466, 523, 466, 415, 349], genrePack: 'pop', tier: 'hard' },
  { id: 'when-im-in-your-arms-cleo', title: "When I'm in Your Arms", artist: 'Cleo Sol', year: 2020, query: 'When Im in Your Arms Cleo Sol', synthNotes: [330, 392, 440, 523, 440, 392, 330], genrePack: 'pop', tier: 'hard' },
  { id: 'bittersweet-lianne', title: 'Bittersweet', artist: 'Lianne La Havas', year: 2020, query: 'Bittersweet Lianne La Havas', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'pop', tier: 'hard' },
  { id: 'evergreen-omar-apollo', title: 'Evergreen', artist: 'Omar Apollo', year: 2022, query: 'Evergreen Omar Apollo', synthNotes: [392, 440, 493, 587, 493, 440, 392], genrePack: 'pop', tier: 'hard' },
  { id: 'show-me-how-men-i-trust', title: 'Show Me How', artist: 'Men I Trust', year: 2018, query: 'Show Me How Men I Trust', synthNotes: [370, 415, 493, 554, 493, 415, 370], genrePack: 'throwbacks', tier: 'hard' },
  // ---- Harder / Niche Indie, Dream Pop, Shoegaze, Funk & Alt-Rock (20) ----
  { id: 'chamber-of-reflection', title: 'Chamber of Reflection', artist: 'Mac DeMarco', year: 2014, query: 'Chamber of Reflection Mac DeMarco', synthNotes: [493, 554, 587, 659, 587, 554, 493], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'space-song-beach-house', title: 'Space Song', artist: 'Beach House', year: 2015, query: 'Space Song Beach House', synthNotes: [311, 392, 466, 523, 466, 392, 311], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'myth-beach-house', title: 'Myth', artist: 'Beach House', year: 2012, query: 'Myth Beach House', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'cherry-coloured-funk', title: 'Cherry-coloured Funk', artist: 'Cocteau Twins', year: 1990, query: 'Cherry-coloured Funk Cocteau Twins', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'when-the-sun-hits', title: 'When the Sun Hits', artist: 'Slowdive', year: 1993, query: 'When the Sun Hits Slowdive', synthNotes: [392, 440, 493, 587, 493, 440, 392], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'apocalypse-cas', title: 'Apocalypse', artist: 'Cigarettes After Sex', year: 2017, query: 'Apocalypse Cigarettes After Sex', synthNotes: [349, 440, 493, 523, 493, 440, 349], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'time-moves-slow', title: 'Time Moves Slow', artist: 'BADBADNOTGOOD ft. Samuel T. Herring', year: 2016, query: 'Time Moves Slow BADBADNOTGOOD', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'people-everywhere-khruangbin', title: 'People Everywhere (Still Alive)', artist: 'Khruangbin', year: 2015, query: 'People Everywhere Still Alive Khruangbin', synthNotes: [392, 440, 493, 523, 493, 440, 392], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'maria-tambien-khruangbin', title: 'Maria También', artist: 'Khruangbin', year: 2018, query: 'Maria Tambien Khruangbin', synthNotes: [330, 349, 415, 440, 415, 349, 330], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'dean-town-vulfpeck', title: 'Dean Town', artist: 'Vulfpeck', year: 2016, query: 'Dean Town Vulfpeck', synthNotes: [370, 415, 493, 554, 493, 415, 370], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'wait-for-the-moment-vulfpeck', title: 'Wait for the Moment', artist: 'Vulfpeck', year: 2013, query: 'Wait for the Moment Vulfpeck', synthNotes: [349, 392, 440, 523, 440, 392, 349], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'new-person-tame-impala', title: 'New Person, Same Old Mistakes', artist: 'Tame Impala', year: 2015, query: 'New Person Same Old Mistakes Tame Impala', synthNotes: [311, 349, 392, 466, 392, 349, 311], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'let-it-happen-tame-impala', title: 'Let It Happen', artist: 'Tame Impala', year: 2015, query: 'Let It Happen Tame Impala', synthNotes: [370, 415, 493, 554, 622, 554, 493], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'tieduprightnow-parcels', title: 'Tieduprightnow', artist: 'Parcels', year: 2018, query: 'Tieduprightnow Parcels', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'walking-on-a-dream', title: 'Walking on a Dream', artist: 'Empire of the Sun', year: 2008, query: 'Walking on a Dream Empire of the Sun', synthNotes: [466, 523, 587, 698, 587, 523, 466], genrePack: 'throwbacks', tier: 'standard' },
  { id: 'young-folks', title: 'Young Folks', artist: 'Peter Bjorn and John', year: 2006, query: 'Young Folks Peter Bjorn and John', synthNotes: [523, 587, 659, 587, 523, 440, 493], genrePack: 'throwbacks', tier: 'standard' },
  { id: 'a-punk-vampire-weekend', title: 'A-Punk', artist: 'Vampire Weekend', year: 2008, query: 'A-Punk Vampire Weekend', synthNotes: [587, 587, 659, 587, 523, 493, 440], genrePack: 'throwbacks', tier: 'standard' },
  { id: 'take-a-walk-passion-pit', title: 'Take a Walk', artist: 'Passion Pit', year: 2012, query: 'Take a Walk Passion Pit', synthNotes: [493, 554, 587, 659, 587, 554, 493], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'sleepyhead-passion-pit', title: 'Sleepyhead', artist: 'Passion Pit', year: 2008, query: 'Sleepyhead Passion Pit', synthNotes: [523, 587, 659, 784, 659, 587, 523], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'what-you-know-two-door', title: 'What You Know', artist: 'Two Door Cinema Club', year: 2010, query: 'What You Know Two Door Cinema Club', synthNotes: [493, 554, 622, 659, 622, 554, 493], genrePack: 'throwbacks', tier: 'standard' },
  // ---- Harder / Niche Jazz-Hop, Hip-Hop Classics, Japanese Deep Cuts & K-R&B (25) ----
  { id: 'feather-nujabes', title: 'Feather', artist: 'Nujabes ft. Cise Starr', year: 2005, query: 'Feather Nujabes Cise Starr', synthNotes: [440, 493, 523, 587, 523, 493, 440], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'luv-sic-pt3-nujabes', title: 'Luv(sic.) Pt. 3', artist: 'Nujabes ft. Shing02', year: 2005, query: 'Luv sic pt 3 Nujabes Shing02', synthNotes: [392, 440, 493, 523, 493, 440, 392], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'aruarian-dance-nujabes', title: 'Aruarian Dance', artist: 'Nujabes', year: 2004, query: 'Aruarian Dance Nujabes', synthNotes: [349, 440, 493, 523, 493, 440, 349], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'doomsday-mf-doom', title: 'Doomsday', artist: 'MF DOOM', year: 1999, query: 'Doomsday MF DOOM', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'rapp-snitch-knishes', title: 'Rapp Snitch Knishes', artist: 'MF DOOM ft. Mr. Fantastik', year: 2004, query: 'Rapp Snitch Knishes MF DOOM', synthNotes: [311, 370, 415, 466, 415, 370, 311], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'accordion-madvillain', title: 'Accordion', artist: 'Madvillain', year: 2004, query: 'Accordion Madvillain', synthNotes: [349, 392, 466, 440, 392, 349, 311], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'shook-ones-mobb-deep', title: 'Shook Ones, Pt. II', artist: 'Mobb Deep', year: 1995, query: 'Shook Ones Pt II Mobb Deep', synthNotes: [293, 349, 330, 293, 261, 293, 349], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'ny-state-of-mind-nas', title: 'N.Y. State of Mind', artist: 'Nas', year: 1994, query: 'NY State of Mind Nas', synthNotes: [261, 311, 349, 330, 311, 261, 233], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'kick-push-lupe', title: 'Kick, Push', artist: 'Lupe Fiasco', year: 2006, query: 'Kick Push Lupe Fiasco', synthNotes: [392, 440, 493, 587, 493, 440, 392], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'earfquake-tyler', title: 'EARFQUAKE', artist: 'Tyler, the Creator', year: 2019, query: 'EARFQUAKE Tyler the Creator', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'pop', tier: 'standard' },
  { id: 'hatachi-no-koi-lamp', title: 'Hatachi no Koi', artist: 'Lamp', year: 2008, query: 'Hatachi no Koi Lamp', synthNotes: [440, 493, 554, 622, 554, 493, 440], genrePack: 'japanese', tier: 'hard' },
  { id: 'yume-utsutsu-lamp', title: 'Yume Utsutsu', artist: 'Lamp', year: 2008, query: 'Yume Utsutsu Lamp', synthNotes: [392, 440, 493, 587, 493, 440, 392], genrePack: 'japanese', tier: 'hard' },
  { id: 'sparkle-tatsuro', title: 'Sparkle', artist: 'Tatsuro Yamashita', year: 1982, query: 'Sparkle Tatsuro Yamashita', synthNotes: [415, 493, 554, 622, 554, 493, 415], genrePack: 'japanese', tier: 'hard' },
  { id: 'bay-city-junko', title: 'Bay City', artist: 'Junko Yagami', year: 1983, query: 'Bay City Junko Yagami', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'japanese', tier: 'hard' },
  { id: 'shyness-boy-anri', title: 'Shyness Boy', artist: 'Anri', year: 1983, query: 'Shyness Boy Anri', synthNotes: [440, 523, 587, 659, 587, 523, 440], genrePack: 'japanese', tier: 'hard' },
  { id: 'dress-down-kaoru', title: 'Dress Down', artist: 'Kaoru Akimoto', year: 1986, query: 'Dress Down Kaoru Akimoto', synthNotes: [349, 440, 493, 523, 493, 440, 349], genrePack: 'japanese', tier: 'hard' },
  { id: 'kaiju-no-hanauta-vaundy', title: 'Kaiju no Hanauta', artist: 'Vaundy', year: 2020, query: 'Kaiju no Hanauta Vaundy', synthNotes: [466, 523, 587, 698, 587, 523, 466], genrePack: 'japanese', tier: 'hard' },
  { id: 'odoriko-vaundy', title: 'Odoriko', artist: 'Vaundy', year: 2021, query: 'Odoriko Vaundy', synthNotes: [392, 440, 493, 554, 493, 440, 392], genrePack: 'japanese', tier: 'hard' },
  { id: 'marunouchi-sadistic', title: 'Marunouchi Sadistic', artist: 'Sheena Ringo', year: 1999, query: 'Marunouchi Sadistic Sheena Ringo', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'japanese', tier: 'hard' },
  { id: 'tabun-yoasobi', title: 'Tabun', artist: 'YOASOBI', year: 2020, query: 'Tabun YOASOBI', synthNotes: [440, 493, 554, 587, 554, 493, 440], genrePack: 'japanese', tier: 'hard' },
  { id: 'instagram-dean', title: 'Instagram', artist: 'DEAN', year: 2017, query: 'Instagram DEAN', synthNotes: [370, 440, 493, 554, 493, 440, 370], genrePack: 'pop', tier: 'hard' },
  { id: 'd-half-moon-dean', title: 'D (Half Moon)', artist: 'DEAN ft. Gaeko', year: 2016, query: 'D Half Moon DEAN Gaeko', synthNotes: [330, 392, 440, 493, 440, 392, 330], genrePack: 'pop', tier: 'hard' },
  { id: 'ditto-newjeans', title: 'Ditto', artist: 'NewJeans', year: 2022, query: 'Ditto NewJeans', synthNotes: [440, 493, 554, 659, 554, 493, 440], genrePack: 'pop', tier: 'standard' },
  { id: 'breezeblocks-alt-j', title: 'Breezeblocks', artist: 'alt-J', year: 2012, query: 'Breezeblocks alt-J', synthNotes: [349, 440, 493, 523, 493, 440, 349], genrePack: 'throwbacks', tier: 'hard' },
  { id: 'teardrop-massive-attack', title: 'Teardrop', artist: 'Massive Attack', year: 1998, query: 'Teardrop Massive Attack', synthNotes: [440, 523, 587, 659, 587, 523, 440], genrePack: 'throwbacks', tier: 'hard' },
];

const CLIP_STEPS = [0.5, 1, 2, 4, 8];
const THINK_GAP_MS = 4500;
const FINAL_THINK_GAP_MS = 6000;
const STEP_POINTS = [1000, 800, 600, 400, 250];
const TOTAL_ROUNDS = 5;

interface CachedPreview {
  previewUrl: string | null;
  artworkUrl: string | null;
}

const previewCache = new Map<string, CachedPreview>();

async function fetchDeezerPreview(song: SongDef): Promise<CachedPreview> {
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3500);
    const url = `https://api.deezer.com/search?q=${encodeURIComponent(song.query)}&limit=1`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      data?: Array<{ preview?: string; album?: { cover_medium?: string; cover_big?: string } }>;
    };
    const first = json.data?.[0];
    return {
      previewUrl: first?.preview || null,
      artworkUrl: first?.album?.cover_big ?? first?.album?.cover_medium ?? null,
    };
  } catch {
    return { previewUrl: null, artworkUrl: null };
  }
}

async function fetchItunesPreview(song: SongDef): Promise<CachedPreview> {
  const existing = previewCache.get(song.id);
  if (existing) return existing;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) {
    return { previewUrl: null, artworkUrl: null };
  }
  let data: CachedPreview = { previewUrl: null, artworkUrl: null };
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3500);
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(song.query)}&media=music&entity=song&limit=1`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(t);
    if (res.ok) {
      const json = (await res.json()) as {
        results?: Array<{ previewUrl?: string; artworkUrl100?: string }>;
      };
      const first = json.results?.[0];
      data = {
        previewUrl: first?.previewUrl ?? null,
        artworkUrl: first?.artworkUrl100?.replace('100x100', '300x300') ?? null,
      };
    }
  } catch {
    // Fall through to Deezer backup
  }

  // Secondary free 30s MP3 preview fallback via Deezer Public Search API (no key required!)
  if (!data.previewUrl) {
    const deezer = await fetchDeezerPreview(song);
    if (deezer.previewUrl) {
      data = {
        previewUrl: deezer.previewUrl,
        artworkUrl: data.artworkUrl ?? deezer.artworkUrl,
      };
    }
  }

  if (data.previewUrl) {
    previewCache.set(song.id, data);
  }
  return data;
}

/** Pre-warm a rotating sample of popular Song Blitz tracks on server startup so Round 1 plays real audio immediately. */
export function prewarmSongBlitzPreviews(): void {
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return;
  const sample = SONG_LIBRARY.slice(0, 12);
  void Promise.allSettled(sample.map((s) => fetchItunesPreview(s)));
}

export class SongBlitzGame implements ManagedMinigameEngine {
  readonly kind = 'song-blitz' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, SongBlitzPlayerState>();
  private matchSongs: SongDef[] = [];
  private backupStandard: SongDef[] = [];
  private backupHard: SongDef[] = [];
  private usedSongIds = new Set<string>();
  private packEpoch = 0;
  private pack: SongBlitzPack = 'all';

  private phase: SongBlitzState['phase'] = 'countdown';
  private roundIndex = 0;
  private clipStep = 1; // 1..5
  private currentChoices: SongBlitzChoice[] = [];
  private currentPreviewUrl: string | null = null;
  private currentArtworkUrl: string | null = null;
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
  private stepTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(players: Player[], options: EngineCallbacks = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.onStateChange = options.onStateChange;
    this.timerMultiplier = options.timerMultiplier ?? 1;

    for (const p of players) {
      this.players.set(p.id, {
        playerId: p.id,
        name: p.name,
        avatarId: p.avatarId,
        connected: p.connected,
        score: 0,
        streak: 0,
        guessedCurrentRound: false,
        correctCurrentRound: false,
        lastRoundPoints: 0,
      });
    }

    this.initPack('all');
  }

  private getSongPack(song: SongDef, idx: number): 'pop' | 'japanese' | 'throwbacks' | 'edm' {
    if (song.genrePack) return song.genrePack;
    return idx >= 24 && idx < 49 ? 'japanese' : 'pop';
  }

  private getPoolForPack(pack: SongBlitzPack): SongDef[] {
    if (pack === 'all') return [...SONG_LIBRARY];
    return SONG_LIBRARY.filter((s, idx) => this.getSongPack(s, idx) === pack);
  }

  private initPack(pack: SongBlitzPack): void {
    this.clearTimers();
    this.pack = pack;
    this.roundIndex = 0;
    this.winnerIds = [];
    for (const p of this.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.guessedCurrentRound = false;
      p.correctCurrentRound = false;
      p.lastRoundPoints = 0;
    }

    const shuffle = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(this.rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const pool = this.getPoolForPack(pack);
    const standardPool = shuffle(pool.filter((s) => s.tier !== 'hard'));
    const hardPool = shuffle(pool.filter((s) => s.tier === 'hard'));

    // Rounds 1-3: accessible / standard tracks; Rounds 4-5: harder / deeper niche cuts!
    const standardCount = Math.max(1, TOTAL_ROUNDS - 2);
    const chosen: SongDef[] = [];
    const usedIds = new Set<string>();

    const takeFrom = (list: SongDef[], n: number) => {
      for (const s of list) {
        if (chosen.length >= TOTAL_ROUNDS || n <= 0) break;
        if (usedIds.has(s.id)) continue;
        chosen.push(s);
        usedIds.add(s.id);
        n--;
      }
    };

    takeFrom(standardPool, standardCount);
    takeFrom(hardPool, TOTAL_ROUNDS - chosen.length);
    takeFrom(shuffle(pool), TOTAL_ROUNDS - chosen.length);

    this.matchSongs = chosen;
    this.usedSongIds = usedIds;
    this.backupStandard = standardPool.filter((s) => !usedIds.has(s.id));
    this.backupHard = hardPool.filter((s) => !usedIds.has(s.id));
    this.packEpoch += 1;
    const epoch = this.packEpoch;

    // Pre-fetch iTunes previews in background & auto-swap dead/missing previews with backups
    for (let slotIdx = 0; slotIdx < this.matchSongs.length; slotIdx++) {
      void this.ensurePreviewForSlot(slotIdx, epoch);
    }

    this.phase = 'countdown';
    this.schedule(2600, () => this.startRound(0));
    this.emit();
  }

  private buildChoicesFor(target: SongDef): SongBlitzChoice[] {
    const packPool = this.getPoolForPack(this.pack);
    const distractors = (packPool.length >= 6 ? packPool : SONG_LIBRARY).filter(
      (s) => s.id !== target.id
    );
    for (let i = distractors.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [distractors[i], distractors[j]] = [distractors[j], distractors[i]];
    }
    const choices: SongBlitzChoice[] = [target, ...distractors.slice(0, 5)].map((s) => ({
      id: s.id,
      title: s.title,
      artist: s.artist,
    }));
    for (let i = choices.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [choices[i], choices[j]] = [choices[j], choices[i]];
    }
    return choices;
  }

  private popBackupSong(wantHard: boolean): SongDef | null {
    const primary = wantHard ? this.backupHard : this.backupStandard;
    const secondary = wantHard ? this.backupStandard : this.backupHard;
    const next = primary.shift() ?? secondary.shift() ?? null;
    if (next) this.usedSongIds.add(next.id);
    return next;
  }

  private async ensurePreviewForSlot(slotIdx: number, epoch: number): Promise<void> {
    const original = this.matchSongs[slotIdx];
    if (!original) return;

    const firstRes = await fetchItunesPreview(original);
    if (this.disposed || epoch !== this.packEpoch) return;

    if (firstRes.previewUrl) {
      if (this.matchSongs[this.roundIndex]?.id === original.id && !this.currentPreviewUrl) {
        this.currentPreviewUrl = firstRes.previewUrl;
        this.currentArtworkUrl = firstRes.artworkUrl;
        this.emit();
      }
      return;
    }

    // Missing preview URL — attempt up to 3 backup replacements from the same pack/tier
    const wantHard = original.tier === 'hard' || slotIdx >= TOTAL_ROUNDS - 2;
    for (let attempt = 0; attempt < 3; attempt++) {
      if (this.disposed || epoch !== this.packEpoch) return;
      const canSwapSlot =
        slotIdx > this.roundIndex ||
        (slotIdx === this.roundIndex && this.phase === 'countdown') ||
        (slotIdx === this.roundIndex &&
          this.phase === 'listening' &&
          Array.from(this.players.values()).every((p) => !p.guessedCurrentRound));
      if (!canSwapSlot) return;

      const backup = this.popBackupSong(wantHard);
      if (!backup) return;
      const backupRes = await fetchItunesPreview(backup);
      if (this.disposed || epoch !== this.packEpoch) return;

      if (backupRes.previewUrl) {
        // Re-check before mutating in case round advanced during fetch
        const stillSafe =
          slotIdx > this.roundIndex ||
          (slotIdx === this.roundIndex && this.phase === 'countdown') ||
          (slotIdx === this.roundIndex &&
            this.phase === 'listening' &&
            Array.from(this.players.values()).every((p) => !p.guessedCurrentRound));
        if (!stillSafe) return;

        this.matchSongs[slotIdx] = backup;
        if (slotIdx === this.roundIndex && this.phase === 'listening') {
          this.currentPreviewUrl = backupRes.previewUrl;
          this.currentArtworkUrl = backupRes.artworkUrl;
          this.currentChoices = this.buildChoicesFor(backup);
          this.emit();
        }
        return;
      }
    }
  }

  private clearTimers(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingNext = null;
    if (this.stepTimer) {
      clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimers();
    const now = this.now();
    this.phaseStartedAt = now;
    this.phaseDurationMs = ms;
    this.phaseEndsAt = now + ms;
    this.pendingNext = fn;
    this.timer = setTimeout(() => {
      if (this.disposed) return;
      const next = this.pendingNext;
      this.pendingNext = null;
      next?.();
    }, ms);
  }

  skipRound(): void {
    if (this.disposed || this.phase === 'game_over') return;
    const next = this.pendingNext;
    this.clearTimers();
    if (next) {
      next();
    } else if (this.phase === 'listening') {
      this.finishRound();
    }
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private stepDurationMs(step: number): number {
    const clipMs = (CLIP_STEPS[Math.min(step - 1, CLIP_STEPS.length - 1)] ?? 8) * 1000;
    const gapMs = step >= CLIP_STEPS.length ? FINAL_THINK_GAP_MS : THINK_GAP_MS;
    return Math.round((clipMs + gapMs) * this.timerMultiplier);
  }

  private remainingListeningMs(fromStep: number): number {
    let total = 0;
    for (let s = fromStep; s <= CLIP_STEPS.length; s++) {
      total += this.stepDurationMs(s);
    }
    return total;
  }

  private scheduleCurrentClipStep(): void {
    this.clearTimers();
    const now = this.now();
    const remainingTotal = this.remainingListeningMs(this.clipStep);
    this.phaseStartedAt = now;
    this.phaseDurationMs = remainingTotal;
    this.phaseEndsAt = now + remainingTotal;
    this.pendingNext = () => this.finishRound();

    const waitMs = this.stepDurationMs(this.clipStep);
    this.stepTimer = setTimeout(() => {
      if (this.disposed || this.phase !== 'listening') return;
      if (this.clipStep < CLIP_STEPS.length) {
        this.clipStep += 1;
        this.scheduleCurrentClipStep();
        this.emit();
      } else {
        this.finishRound();
      }
    }, waitMs);
  }

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.clipStep = 1;
    this.phase = 'listening';

    const target = this.matchSongs[idx];
    const cached = previewCache.get(target.id);
    this.currentPreviewUrl = cached?.previewUrl ?? null;
    this.currentArtworkUrl = cached?.artworkUrl ?? null;

    // Pick 5 distractors from the active pack + target, shuffle
    this.currentChoices = this.buildChoicesFor(target);

    for (const p of this.players.values()) {
      p.guessedCurrentRound = false;
      p.correctCurrentRound = false;
      p.lastRoundPoints = 0;
    }

    this.scheduleCurrentClipStep();
    this.emit();
  }

  private finishRound(): void {
    this.clearTimers();
    for (const p of this.players.values()) {
      if (!p.correctCurrentRound) {
        p.streak = 0;
      }
    }
    this.phase = 'round_result';
    this.schedule(4500, () => {
      if (this.roundIndex + 1 < this.matchSongs.length) {
        this.startRound(this.roundIndex + 1);
      } else {
        this.finishGame();
      }
    });
    this.emit();
  }

  private finishGame(): void {
    this.clearTimers();
    this.phase = 'game_over';
    const sorted = this.getSortedPlayers();
    if (sorted.length > 0) {
      const top = sorted[0].score;
      this.winnerIds = sorted.filter((p) => p.score === top).map((p) => p.playerId);
    }
    this.phaseStartedAt = this.now();
    this.phaseDurationMs = 0;
    this.phaseEndsAt = this.phaseStartedAt;
    this.emit();
  }

  private getSortedPlayers(): SongBlitzPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => b.score - a.score || b.streak - a.streak || a.name.localeCompare(b.name));
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action === 'set_pack') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can switch music packs.' };
      const nextPack: SongBlitzPack =
        data?.pack === 'japanese' ||
        data?.pack === 'pop' ||
        data?.pack === 'throwbacks' ||
        data?.pack === 'edm'
          ? data.pack
          : 'all';
      this.initPack(nextPack);
      return { ok: true, data: { pack: nextPack } };
    }

    if (action === 'extend_clip') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can unlock more audio.' };
      if (this.phase !== 'listening') return { ok: false, error: 'Not in listening phase.' };
      if (this.clipStep < CLIP_STEPS.length) {
        this.clipStep += 1;
        this.scheduleCurrentClipStep();
        this.emit();
      }
      return { ok: true };
    }

    if (action === 'guess') {
      if (!playerId) return { ok: false, error: 'Player required.' };
      if (this.phase !== 'listening') return { ok: false, error: 'Round is not accepting guesses.' };
      const player = this.players.get(playerId);
      if (!player) return { ok: false, error: 'Player not in match.' };
      if (player.guessedCurrentRound) return { ok: false, error: 'Already guessed this round.' };

      const choiceId = String(data?.songId ?? '');
      const target = this.matchSongs[this.roundIndex];
      const correct = choiceId === target.id;
      player.guessedCurrentRound = true;
      player.correctCurrentRound = correct;

      if (correct) {
        player.streak += 1;
        const base = STEP_POINTS[Math.min(this.clipStep - 1, STEP_POINTS.length - 1)];
        const bonus = (player.streak - 1) * 75;
        player.lastRoundPoints = base + bonus;
        player.score += player.lastRoundPoints;
      } else {
        player.streak = 0;
        player.lastRoundPoints = 0;
      }

      const active = Array.from(this.players.values()).filter((p) => p.connected);
      if (active.length > 0 && active.every((p) => p.guessedCurrentRound)) {
        this.finishRound();
      } else {
        this.emit();
      }
      return { ok: true, data: { correct, points: player.lastRoundPoints } };
    }

    return { ok: false, error: 'Unknown action.' };
  }

  syncPlayers(players: Player[]): void {
    const map = new Map(players.map((p) => [p.id, p]));
    for (const [id, existing] of this.players.entries()) {
      const live = map.get(id);
      if (live) {
        existing.name = live.name;
        existing.avatarId = live.avatarId;
        existing.connected = live.connected;
      } else {
        existing.connected = false;
      }
    }
    this.emit();
  }

  getState(): SongBlitzState {
    const target = this.matchSongs[this.roundIndex] ?? null;
    const revealed = this.phase === 'round_result' || this.phase === 'game_over';
    return {
      phase: this.phase,
      pack: this.pack,
      roundNumber: this.roundIndex + 1,
      totalRounds: this.matchSongs.length,
      currentRound: target
        ? {
            roundNumber: this.roundIndex + 1,
            clipSeconds: CLIP_STEPS[Math.min(this.clipStep - 1, CLIP_STEPS.length - 1)],
            clipStep: this.clipStep,
            previewUrl: this.currentPreviewUrl,
            hintArtworkUrl: this.clipStep >= 4 ? this.currentArtworkUrl : null,
            synthNotes: target.synthNotes,
            choices: this.currentChoices,
            isHardRound: target.tier === 'hard' || this.roundIndex >= TOTAL_ROUNDS - 2,
            revealedTrack: revealed
              ? {
                  title: target.title,
                  artist: target.artist,
                  artworkUrl: this.currentArtworkUrl,
                  year: target.year,
                }
              : null,
          }
        : null,
      phaseStartedAt: this.phaseStartedAt,
      phaseEndsAt: this.phaseEndsAt,
      phaseDurationMs: this.phaseDurationMs,
      serverNow: this.now(),
      players: this.getSortedPlayers(),
      winnerIds: [...this.winnerIds],
    };
  }

  getCompletionOutcome(): MinigameCompletionOutcome | null {
    if (this.phase !== 'game_over') return null;
    const sorted = this.getSortedPlayers();
    const top = sorted[0];
    return {
      winnerIds: [...this.winnerIds],
      orderedPlayers: sorted.map((p) => ({
        playerId: p.playerId,
        name: p.name,
        avatarId: p.avatarId,
        score: p.score,
      })),
      winningDetail: top ? `${top.score.toLocaleString()} pts` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimers();
  }
}
