import type {
  HigherLowerDeck,
  HigherLowerItem,
  HigherLowerPlayerState,
  HigherLowerState,
  Player,
} from '@friends-box/shared';
import type {
  EngineCallbacks,
  ManagedMinigameEngine,
  MinigameCompletionOutcome,
} from './minigameEngine.js';

const TOTAL_ROUNDS = 7;

/** Real-world monthly Google search volumes (approximate global averages, in thousands/month) */
const HIGHER_LOWER_POOL: readonly HigherLowerItem[] = [
  { id: 'youtube', label: 'YouTube', subtitle: 'Video platform', category: 'Tech', emoji: '▶️', value: 1120000, unit: 'monthly searches (K)' },
  { id: 'weather', label: 'Weather', subtitle: 'Daily forecast', category: 'Everyday', emoji: '🌦️', value: 680000, unit: 'monthly searches (K)' },
  { id: 'amazon', label: 'Amazon', subtitle: 'Online shopping', category: 'Brands', emoji: '📦', value: 520000, unit: 'monthly searches (K)' },
  { id: 'chatgpt', label: 'ChatGPT', subtitle: 'AI assistant', category: 'Tech', emoji: '🤖', value: 380000, unit: 'monthly searches (K)' },
  { id: 'netflix', label: 'Netflix', subtitle: 'Streaming giant', category: 'Entertainment', emoji: '🎬', value: 245000, unit: 'monthly searches (K)' },
  { id: 'instagram', label: 'Instagram', subtitle: 'Social media', category: 'Tech', emoji: '📸', value: 410000, unit: 'monthly searches (K)' },
  { id: 'tiktok', label: 'TikTok', subtitle: 'Short-form video', category: 'Tech', emoji: '🎵', value: 290000, unit: 'monthly searches (K)' },
  { id: 'roblox', label: 'Roblox', subtitle: 'Online game platform', category: 'Gaming', emoji: '🧱', value: 165000, unit: 'monthly searches (K)' },
  { id: 'minecraft', label: 'Minecraft', subtitle: 'Sandbox game', category: 'Gaming', emoji: '⛏️', value: 110000, unit: 'monthly searches (K)' },
  { id: 'fortnite', label: 'Fortnite', subtitle: 'Battle royale', category: 'Gaming', emoji: '🪂', value: 78000, unit: 'monthly searches (K)' },
  { id: 'pokemon', label: 'Pokémon', subtitle: 'Cards & games', category: 'Gaming', emoji: '⚡', value: 64000, unit: 'monthly searches (K)' },
  { id: 'league-of-legends', label: 'League of Legends', subtitle: 'MOBA game', category: 'Gaming', emoji: '⚔️', value: 45000, unit: 'monthly searches (K)' },
  { id: 'valorant', label: 'Valorant', subtitle: 'Tactical shooter', category: 'Gaming', emoji: '🎯', value: 36000, unit: 'monthly searches (K)' },
  { id: 'maplestory', label: 'MapleStory', subtitle: '2D MMORPG', category: 'Gaming', emoji: '🍁', value: 4200, unit: 'monthly searches (K)' },
  { id: 'wordle', label: 'Wordle', subtitle: 'Daily word puzzle', category: 'Gaming', emoji: '🟩', value: 92000, unit: 'monthly searches (K)' },
  { id: 'taylor-swift', label: 'Taylor Swift', subtitle: 'Pop superstar', category: 'Music', emoji: '🎤', value: 68000, unit: 'monthly searches (K)' },
  { id: 'cristiano-ronaldo', label: 'Cristiano Ronaldo', subtitle: 'Football icon', category: 'Sports', emoji: '⚽', value: 55000, unit: 'monthly searches (K)' },
  { id: 'lionel-messi', label: 'Lionel Messi', subtitle: 'Football legend', category: 'Sports', emoji: '🏆', value: 48000, unit: 'monthly searches (K)' },
  { id: 'lebron-james', label: 'LeBron James', subtitle: 'NBA star', category: 'Sports', emoji: '🏀', value: 22000, unit: 'monthly searches (K)' },
  { id: 'connor-mcdavid', label: 'Connor McDavid', subtitle: 'Edmonton Oilers captain', category: 'Sports', emoji: '🏒', value: 2900, unit: 'monthly searches (K)' },
  { id: 'nba', label: 'NBA', subtitle: 'Basketball league', category: 'Sports', emoji: '🏀', value: 135000, unit: 'monthly searches (K)' },
  { id: 'nhl', label: 'NHL', subtitle: 'Hockey league', category: 'Sports', emoji: '🏒', value: 54000, unit: 'monthly searches (K)' },
  { id: 'ufc', label: 'UFC', subtitle: 'Mixed martial arts', category: 'Sports', emoji: '🥊', value: 41000, unit: 'monthly searches (K)' },
  { id: 'costco', label: 'Costco', subtitle: 'Warehouse club', category: 'Brands', emoji: '🛒', value: 74000, unit: 'monthly searches (K)' },
  { id: 'mcdonalds', label: "McDonald's", subtitle: 'Fast food chain', category: 'Food', emoji: '🍟', value: 62000, unit: 'monthly searches (K)' },
  { id: 'starbucks', label: 'Starbucks', subtitle: 'Coffee chain', category: 'Food', emoji: '☕', value: 46000, unit: 'monthly searches (K)' },
  { id: 'tim-hortons', label: 'Tim Hortons', subtitle: 'Canadian coffee', category: 'Food', emoji: '🍩', value: 14500, unit: 'monthly searches (K)' },
  { id: 'pizza', label: 'Pizza', subtitle: 'Everyone’s favourite', category: 'Food', emoji: '🍕', value: 38000, unit: 'monthly searches (K)' },
  { id: 'sushi', label: 'Sushi', subtitle: 'Japanese cuisine', category: 'Food', emoji: '🍣', value: 21000, unit: 'monthly searches (K)' },
  { id: 'ramen', label: 'Ramen', subtitle: 'Noodle soup', category: 'Food', emoji: '🍜', value: 12800, unit: 'monthly searches (K)' },
  { id: 'dim-sum', label: 'Dim Sum', subtitle: 'Cantonese brunch', category: 'Food', emoji: '🥟', value: 3100, unit: 'monthly searches (K)' },
  { id: 'bubble-tea', label: 'Bubble Tea', subtitle: 'Boba drink', category: 'Food', emoji: '🧋', value: 6400, unit: 'monthly searches (K)' },
  { id: 'bitcoin', label: 'Bitcoin', subtitle: 'Cryptocurrency', category: 'Finance', emoji: '🪙', value: 58000, unit: 'monthly searches (K)' },
  { id: 'tesla', label: 'Tesla', subtitle: 'EV automaker', category: 'Brands', emoji: '⚡', value: 33000, unit: 'monthly searches (K)' },
  { id: 'iphone', label: 'iPhone', subtitle: 'Apple smartphone', category: 'Tech', emoji: '📱', value: 84000, unit: 'monthly searches (K)' },
  { id: 'spotify', label: 'Spotify', subtitle: 'Music streaming', category: 'Tech', emoji: '🎧', value: 148000, unit: 'monthly searches (K)' },
  { id: 'discord', label: 'Discord', subtitle: 'Voice & chat app', category: 'Tech', emoji: '💬', value: 89000, unit: 'monthly searches (K)' },
  { id: 'reddit', label: 'Reddit', subtitle: 'Internet forum', category: 'Tech', emoji: '👽', value: 126000, unit: 'monthly searches (K)' },
  { id: 'drake', label: 'Drake', subtitle: 'Rapper', category: 'Music', emoji: '🦉', value: 26000, unit: 'monthly searches (K)' },
  { id: 'kendrick-lamar', label: 'Kendrick Lamar', subtitle: 'Rapper', category: 'Music', emoji: '👑', value: 19500, unit: 'monthly searches (K)' },
  { id: 'anime', label: 'Anime', subtitle: 'Japanese animation', category: 'Entertainment', emoji: '✨', value: 49000, unit: 'monthly searches (K)' },
  { id: 'one-piece', label: 'One Piece', subtitle: 'Manga & anime', category: 'Entertainment', emoji: '🏴‍☠️', value: 24000, unit: 'monthly searches (K)' },
  { id: 'edmonton', label: 'Edmonton', subtitle: 'Capital of Alberta', category: 'Places', emoji: '🏙️', value: 5800, unit: 'monthly searches (K)' },
  { id: 'tokyo', label: 'Tokyo', subtitle: 'Capital of Japan', category: 'Places', emoji: '🗼', value: 16200, unit: 'monthly searches (K)' },
  { id: 'pickleball', label: 'Pickleball', subtitle: 'Paddle sport', category: 'Sports', emoji: '🏓', value: 7600, unit: 'monthly searches (K)' },
  { id: 'volleyball', label: 'Volleyball', subtitle: 'Court sport', category: 'Sports', emoji: '🏐', value: 11400, unit: 'monthly searches (K)' },
  { id: 'bouldering', label: 'Bouldering', subtitle: 'Climbing discipline', category: 'Sports', emoji: '🧗', value: 1850, unit: 'monthly searches (K)' },
  // ---- Classic higherlowergame.com-inspired expansion (Landmarks, Movies, Animals, Mysteries, Cars, Brands, Places) ----
  { id: 'eiffel-tower', label: 'Eiffel Tower', subtitle: 'Paris landmark', category: 'Landmarks', emoji: '🗼', value: 4100, unit: 'monthly searches (K)' },
  { id: 'great-wall', label: 'Great Wall of China', subtitle: 'Ancient wonder', category: 'Landmarks', emoji: '🧱', value: 2400, unit: 'monthly searches (K)' },
  { id: 'machu-picchu', label: 'Machu Picchu', subtitle: 'Incan citadel in Peru', category: 'Landmarks', emoji: '⛰️', value: 2700, unit: 'monthly searches (K)' },
  { id: 'grand-canyon', label: 'Grand Canyon', subtitle: 'Arizona gorge', category: 'Landmarks', emoji: '🏜️', value: 3300, unit: 'monthly searches (K)' },
  { id: 'mount-everest', label: 'Mount Everest', subtitle: 'Highest peak on Earth', category: 'Landmarks', emoji: '🏔️', value: 3900, unit: 'monthly searches (K)' },
  { id: 'statue-of-liberty', label: 'Statue of Liberty', subtitle: 'NYC monument', category: 'Landmarks', emoji: '🗽', value: 2900, unit: 'monthly searches (K)' },
  { id: 'taj-mahal', label: 'Taj Mahal', subtitle: 'Ivory-white mausoleum', category: 'Landmarks', emoji: '🕌', value: 5100, unit: 'monthly searches (K)' },
  { id: 'stonehenge', label: 'Stonehenge', subtitle: 'Prehistoric ring', category: 'Landmarks', emoji: '🪨', value: 1650, unit: 'monthly searches (K)' },
  { id: 'niagara-falls', label: 'Niagara Falls', subtitle: 'Border waterfalls', category: 'Landmarks', emoji: '🌊', value: 4800, unit: 'monthly searches (K)' },
  { id: 'banff', label: 'Banff National Park', subtitle: 'Alberta Rockies gem', category: 'Places', emoji: '🏔️', value: 2200, unit: 'monthly searches (K)' },
  { id: 'harry-potter', label: 'Harry Potter', subtitle: 'Wizarding franchise', category: 'Movies & TV', emoji: '⚡', value: 44000, unit: 'monthly searches (K)' },
  { id: 'star-wars', label: 'Star Wars', subtitle: 'Sci-fi saga', category: 'Movies & TV', emoji: '🌌', value: 31000, unit: 'monthly searches (K)' },
  { id: 'stranger-things', label: 'Stranger Things', subtitle: 'Netflix sci-fi hit', category: 'Movies & TV', emoji: '🔦', value: 18500, unit: 'monthly searches (K)' },
  { id: 'game-of-thrones', label: 'Game of Thrones', subtitle: 'Fantasy series', category: 'Movies & TV', emoji: '🐉', value: 15200, unit: 'monthly searches (K)' },
  { id: 'breaking-bad', label: 'Breaking Bad', subtitle: 'Crime drama', category: 'Movies & TV', emoji: '🧪', value: 11800, unit: 'monthly searches (K)' },
  { id: 'the-office', label: 'The Office', subtitle: 'Mockumentary sitcom', category: 'Movies & TV', emoji: '📎', value: 13400, unit: 'monthly searches (K)' },
  { id: 'shrek', label: 'Shrek', subtitle: 'Iconic green ogre', category: 'Movies & TV', emoji: '🧅', value: 9400, unit: 'monthly searches (K)' },
  { id: 'spider-man', label: 'Spider-Man', subtitle: 'Marvel superhero', category: 'Movies & TV', emoji: '🕷️', value: 27500, unit: 'monthly searches (K)' },
  { id: 'batman', label: 'Batman', subtitle: 'Dark Knight', category: 'Movies & TV', emoji: '🦇', value: 19800, unit: 'monthly searches (K)' },
  { id: 'titanic', label: 'Titanic', subtitle: 'Ship & blockbuster film', category: 'Movies & TV', emoji: '🚢', value: 11200, unit: 'monthly searches (K)' },
  { id: 'godzilla', label: 'Godzilla', subtitle: 'King of the Monsters', category: 'Movies & TV', emoji: '🦖', value: 10600, unit: 'monthly searches (K)' },
  { id: 'studio-ghibli', label: 'Studio Ghibli', subtitle: 'Japanese animation studio', category: 'Entertainment', emoji: '🍃', value: 6800, unit: 'monthly searches (K)' },
  { id: 'attack-on-titan', label: 'Attack on Titan', subtitle: 'Hit anime series', category: 'Entertainment', emoji: '⚔️', value: 9800, unit: 'monthly searches (K)' },
  { id: 'jujutsu-kaisen', label: 'Jujutsu Kaisen', subtitle: 'Supernatural anime', category: 'Entertainment', emoji: '🌀', value: 14200, unit: 'monthly searches (K)' },
  { id: 'illuminati', label: 'Illuminati', subtitle: 'Secret society lore', category: 'Mysteries', emoji: '👁️', value: 2300, unit: 'monthly searches (K)' },
  { id: 'area-51', label: 'Area 51', subtitle: 'Nevada military base', category: 'Mysteries', emoji: '🛸', value: 2800, unit: 'monthly searches (K)' },
  { id: 'bermuda-triangle', label: 'Bermuda Triangle', subtitle: 'Atlantic mystery zone', category: 'Mysteries', emoji: '🔺', value: 2100, unit: 'monthly searches (K)' },
  { id: 'flat-earth', label: 'Flat Earth', subtitle: 'Conspiracy theory', category: 'Mysteries', emoji: '🌍', value: 1500, unit: 'monthly searches (K)' },
  { id: 'bigfoot', label: 'Bigfoot', subtitle: 'Sasquatch cryptid', category: 'Mysteries', emoji: '🦶', value: 2600, unit: 'monthly searches (K)' },
  { id: 'loch-ness', label: 'Loch Ness Monster', subtitle: 'Scottish lake cryptid', category: 'Mysteries', emoji: '🦕', value: 920, unit: 'monthly searches (K)' },
  { id: 'elon-musk', label: 'Elon Musk', subtitle: 'Tech billionaire', category: 'People', emoji: '🚀', value: 39000, unit: 'monthly searches (K)' },
  { id: 'mrbeast', label: 'MrBeast', subtitle: 'YouTube creator', category: 'People', emoji: '💵', value: 28000, unit: 'monthly searches (K)' },
  { id: 'beyonce', label: 'Beyoncé', subtitle: 'Pop & R&B icon', category: 'Music', emoji: '🐝', value: 17500, unit: 'monthly searches (K)' },
  { id: 'bts', label: 'BTS', subtitle: 'K-Pop superstars', category: 'Music', emoji: '💜', value: 34000, unit: 'monthly searches (K)' },
  { id: 'blackpink', label: 'BLACKPINK', subtitle: 'K-Pop girl group', category: 'Music', emoji: '🖤', value: 18900, unit: 'monthly searches (K)' },
  { id: 'michael-jordan', label: 'Michael Jordan', subtitle: 'Basketball GOAT', category: 'Sports', emoji: '👟', value: 10400, unit: 'monthly searches (K)' },
  { id: 'shohei-ohtani', label: 'Shohei Ohtani', subtitle: 'MLB two-way star', category: 'Sports', emoji: '⚾', value: 12100, unit: 'monthly searches (K)' },
  { id: 'formula-1', label: 'Formula 1', subtitle: 'Motorsport championship', category: 'Sports', emoji: '🏎️', value: 37000, unit: 'monthly searches (K)' },
  { id: 'olympics', label: 'Olympics', subtitle: 'Global athletic games', category: 'Sports', emoji: '🏅', value: 29500, unit: 'monthly searches (K)' },
  { id: 'chess', label: 'Chess', subtitle: 'Classic board game', category: 'Gaming', emoji: '♟️', value: 47000, unit: 'monthly searches (K)' },
  { id: 'gta-6', label: 'GTA 6', subtitle: 'Upcoming Rockstar game', category: 'Gaming', emoji: '🌴', value: 25000, unit: 'monthly searches (K)' },
  { id: 'elden-ring', label: 'Elden Ring', subtitle: 'Action RPG', category: 'Gaming', emoji: '💍', value: 11500, unit: 'monthly searches (K)' },
  { id: 'nintendo-switch', label: 'Nintendo Switch', subtitle: 'Hybrid console', category: 'Gaming', emoji: '🎮', value: 18200, unit: 'monthly searches (K)' },
  { id: 'ferrari', label: 'Ferrari', subtitle: 'Italian supercars', category: 'Cars', emoji: '🏎️', value: 15800, unit: 'monthly searches (K)' },
  { id: 'lamborghini', label: 'Lamborghini', subtitle: 'Exotic supercars', category: 'Cars', emoji: '🐂', value: 14900, unit: 'monthly searches (K)' },
  { id: 'porsche', label: 'Porsche', subtitle: 'German sports cars', category: 'Cars', emoji: '🏁', value: 17100, unit: 'monthly searches (K)' },
  { id: 'toyota', label: 'Toyota', subtitle: 'Global automaker', category: 'Cars', emoji: '🚗', value: 36500, unit: 'monthly searches (K)' },
  { id: 'nike', label: 'Nike', subtitle: 'Sportswear giant', category: 'Brands', emoji: '✔️', value: 59000, unit: 'monthly searches (K)' },
  { id: 'adidas', label: 'Adidas', subtitle: 'Three-stripe sportswear', category: 'Brands', emoji: '👟', value: 35000, unit: 'monthly searches (K)' },
  { id: 'ikea', label: 'IKEA', subtitle: 'Flat-pack furniture', category: 'Brands', emoji: '🛋️', value: 67000, unit: 'monthly searches (K)' },
  { id: 'lego', label: 'LEGO', subtitle: 'Interlocking bricks', category: 'Brands', emoji: '🧱', value: 27000, unit: 'monthly searches (K)' },
  { id: 'rolex', label: 'Rolex', subtitle: 'Luxury Swiss watches', category: 'Brands', emoji: '⌚', value: 19200, unit: 'monthly searches (K)' },
  { id: 'disney', label: 'Disney', subtitle: 'Theme parks & studios', category: 'Brands', emoji: '🏰', value: 43000, unit: 'monthly searches (K)' },
  { id: 'nasa', label: 'NASA', subtitle: 'Space agency', category: 'Science', emoji: '🛰️', value: 23500, unit: 'monthly searches (K)' },
  { id: 'black-hole', label: 'Black Hole', subtitle: 'Cosmic gravity well', category: 'Science', emoji: '🕳️', value: 4400, unit: 'monthly searches (K)' },
  { id: 'mars', label: 'Mars', subtitle: 'The Red Planet', category: 'Science', emoji: '🔴', value: 8900, unit: 'monthly searches (K)' },
  { id: 'aurora-borealis', label: 'Northern Lights', subtitle: 'Aurora borealis', category: 'Science', emoji: '🌌', value: 5600, unit: 'monthly searches (K)' },
  { id: 'capybara', label: 'Capybara', subtitle: 'Chill giant rodent', category: 'Animals', emoji: '🦫', value: 6200, unit: 'monthly searches (K)' },
  { id: 'great-white-shark', label: 'Shark', subtitle: 'Ocean apex predator', category: 'Animals', emoji: '🦈', value: 11900, unit: 'monthly searches (K)' },
  { id: 'giant-panda', label: 'Panda', subtitle: 'Bamboo-loving bear', category: 'Animals', emoji: '🐼', value: 9100, unit: 'monthly searches (K)' },
  { id: 'dinosaurs', label: 'Dinosaurs', subtitle: 'Prehistoric reptiles', category: 'Animals', emoji: '🦕', value: 7800, unit: 'monthly searches (K)' },
  { id: 'cats', label: 'Cats', subtitle: 'Internet rulers', category: 'Animals', emoji: '🐱', value: 32000, unit: 'monthly searches (K)' },
  { id: 'dogs', label: 'Dogs', subtitle: 'Best friends', category: 'Animals', emoji: '🐶', value: 38500, unit: 'monthly searches (K)' },
  { id: 'tacos', label: 'Tacos', subtitle: 'Mexican street food', category: 'Food', emoji: '🌮', value: 9600, unit: 'monthly searches (K)' },
  { id: 'chocolate', label: 'Chocolate', subtitle: 'Sweet classic', category: 'Food', emoji: '🍫', value: 14100, unit: 'monthly searches (K)' },
  { id: 'ice-cream', label: 'Ice Cream', subtitle: 'Frozen dessert', category: 'Food', emoji: '🍦', value: 18400, unit: 'monthly searches (K)' },
  { id: 'avocado', label: 'Avocado', subtitle: 'Toast topping', category: 'Food', emoji: '🥑', value: 8200, unit: 'monthly searches (K)' },
  { id: 'matcha', label: 'Matcha', subtitle: 'Japanese green tea', category: 'Food', emoji: '🍵', value: 5300, unit: 'monthly searches (K)' },
  { id: 'hot-pot', label: 'Hot Pot', subtitle: 'Simmering table feast', category: 'Food', emoji: '🍲', value: 4700, unit: 'monthly searches (K)' },
  { id: 'paris', label: 'Paris', subtitle: 'City of Light', category: 'Places', emoji: '🥐', value: 24500, unit: 'monthly searches (K)' },
  { id: 'london', label: 'London', subtitle: 'UK capital', category: 'Places', emoji: '🎡', value: 31500, unit: 'monthly searches (K)' },
  { id: 'dubai', label: 'Dubai', subtitle: 'Skyscraper oasis', category: 'Places', emoji: '🏙️', value: 29000, unit: 'monthly searches (K)' },
  { id: 'hawaii', label: 'Hawaii', subtitle: 'Pacific islands', category: 'Places', emoji: '🌺', value: 13800, unit: 'monthly searches (K)' },
  { id: 'bali', label: 'Bali', subtitle: 'Indonesian paradise', category: 'Places', emoji: '🏝️', value: 10900, unit: 'monthly searches (K)' },
  { id: 'las-vegas', label: 'Las Vegas', subtitle: 'Entertainment capital', category: 'Places', emoji: '🎰', value: 19600, unit: 'monthly searches (K)' },
  // ---- New Unpredictable Categories: Anime, Fashion, Memes, History, Drinks, Hobbies, Board Games, Mythology, Superheroes, Lifestyle ----
  { id: 'naruto', label: 'Naruto', subtitle: 'Ninja anime classic', category: 'Anime & Manga', emoji: '🍥', value: 16800, unit: 'monthly searches (K)' },
  { id: 'demon-slayer', label: 'Demon Slayer', subtitle: 'Kimetsu no Yaiba', category: 'Anime & Manga', emoji: '🗡️', value: 15400, unit: 'monthly searches (K)' },
  { id: 'dragon-ball', label: 'Dragon Ball', subtitle: 'Goku & Saiyans', category: 'Anime & Manga', emoji: '🟠', value: 17900, unit: 'monthly searches (K)' },
  { id: 'death-note', label: 'Death Note', subtitle: 'Psychological thriller anime', category: 'Anime & Manga', emoji: '📓', value: 6100, unit: 'monthly searches (K)' },
  { id: 'chainsaw-man', label: 'Chainsaw Man', subtitle: 'Dark action manga', category: 'Anime & Manga', emoji: '🪚', value: 7300, unit: 'monthly searches (K)' },
  { id: 'spy-x-family', label: 'Spy x Family', subtitle: 'Anya & Forger family', category: 'Anime & Manga', emoji: '🥜', value: 5700, unit: 'monthly searches (K)' },
  { id: 'solo-leveling', label: 'Solo Leveling', subtitle: 'Manhwa & hit anime', category: 'Anime & Manga', emoji: '🌑', value: 12400, unit: 'monthly searches (K)' },
  { id: 'bleach-anime', label: 'Bleach', subtitle: 'Soul Reaper anime', category: 'Anime & Manga', emoji: '⚔️', value: 8700, unit: 'monthly searches (K)' },
  { id: 'gucci', label: 'Gucci', subtitle: 'Italian luxury fashion', category: 'Fashion', emoji: '👜', value: 21500, unit: 'monthly searches (K)' },
  { id: 'louis-vuitton', label: 'Louis Vuitton', subtitle: 'French fashion house', category: 'Fashion', emoji: '💼', value: 23800, unit: 'monthly searches (K)' },
  { id: 'lululemon', label: 'Lululemon', subtitle: 'Canadian athleisure', category: 'Fashion', emoji: '🧘', value: 16400, unit: 'monthly searches (K)' },
  { id: 'uniqlo', label: 'Uniqlo', subtitle: 'Japanese basics brand', category: 'Fashion', emoji: '👕', value: 22400, unit: 'monthly searches (K)' },
  { id: 'zara', label: 'Zara', subtitle: 'Fast-fashion retailer', category: 'Fashion', emoji: '🧥', value: 45500, unit: 'monthly searches (K)' },
  { id: 'crocs', label: 'Crocs', subtitle: 'Foam clog shoes', category: 'Fashion', emoji: '🐊', value: 17300, unit: 'monthly searches (K)' },
  { id: 'supreme', label: 'Supreme', subtitle: 'Box-logo streetwear', category: 'Fashion', emoji: '🧢', value: 6900, unit: 'monthly searches (K)' },
  { id: 'balenciaga', label: 'Balenciaga', subtitle: 'Avant-garde couture', category: 'Fashion', emoji: '🕶️', value: 8300, unit: 'monthly searches (K)' },
  { id: 'sephora', label: 'Sephora', subtitle: 'Beauty & cosmetics', category: 'Fashion', emoji: '💄', value: 37500, unit: 'monthly searches (K)' },
  { id: 'asmr', label: 'ASMR', subtitle: 'Tingly audio videos', category: 'Internet & Memes', emoji: '🎧', value: 26500, unit: 'monthly searches (K)' },
  { id: 'among-us', label: 'Among Us', subtitle: 'Social deduction game', category: 'Internet & Memes', emoji: '📮', value: 11100, unit: 'monthly searches (K)' },
  { id: 'rickroll', label: 'Rickroll', subtitle: 'Never Gonna Give You Up', category: 'Internet & Memes', emoji: '🕺', value: 3200, unit: 'monthly searches (K)' },
  { id: 'mukbang', label: 'Mukbang', subtitle: 'Eating livestream genre', category: 'Internet & Memes', emoji: '🍗', value: 5400, unit: 'monthly searches (K)' },
  { id: 'geoguessr', label: 'GeoGuessr', subtitle: 'Street View map game', category: 'Internet & Memes', emoji: '🗺️', value: 7900, unit: 'monthly searches (K)' },
  { id: 'twitch', label: 'Twitch', subtitle: 'Live gaming streams', category: 'Internet & Memes', emoji: '🟣', value: 69000, unit: 'monthly searches (K)' },
  { id: 'pewdiepie', label: 'PewDiePie', subtitle: 'Classic YouTube creator', category: 'Internet & Memes', emoji: '👊', value: 6300, unit: 'monthly searches (K)' },
  { id: 'skibidi-toilet', label: 'Skibidi Toilet', subtitle: 'Viral animated series', category: 'Internet & Memes', emoji: '🚽', value: 13600, unit: 'monthly searches (K)' },
  { id: 'albert-einstein', label: 'Albert Einstein', subtitle: 'Theoretical physicist', category: 'History', emoji: '🧠', value: 7400, unit: 'monthly searches (K)' },
  { id: 'nikola-tesla', label: 'Nikola Tesla', subtitle: 'AC electricity pioneer', category: 'History', emoji: '⚡', value: 5900, unit: 'monthly searches (K)' },
  { id: 'cleopatra', label: 'Cleopatra', subtitle: 'Queen of Egypt', category: 'History', emoji: '👑', value: 4900, unit: 'monthly searches (K)' },
  { id: 'chernobyl', label: 'Chernobyl', subtitle: '1986 nuclear disaster', category: 'History', emoji: '☢️', value: 4600, unit: 'monthly searches (K)' },
  { id: 'world-war-2', label: 'World War II', subtitle: '1939–1945 global conflict', category: 'History', emoji: '📜', value: 12900, unit: 'monthly searches (K)' },
  { id: 'roman-empire', label: 'Roman Empire', subtitle: 'Ancient civilization', category: 'History', emoji: '🏛️', value: 6700, unit: 'monthly searches (K)' },
  { id: 'vikings', label: 'Vikings', subtitle: 'Norse seafarers', category: 'History', emoji: '🪓', value: 8400, unit: 'monthly searches (K)' },
  { id: 'moon-landing', label: 'Moon Landing', subtitle: 'Apollo 11 mission', category: 'History', emoji: '🌕', value: 2500, unit: 'monthly searches (K)' },
  { id: 'red-bull', label: 'Red Bull', subtitle: 'Energy drink & racing', category: 'Drinks & Snacks', emoji: '🐂', value: 13200, unit: 'monthly searches (K)' },
  { id: 'coca-cola', label: 'Coca-Cola', subtitle: 'Classic soda giant', category: 'Drinks & Snacks', emoji: '🥤', value: 16900, unit: 'monthly searches (K)' },
  { id: 'pepsi', label: 'Pepsi', subtitle: 'Cola rival', category: 'Drinks & Snacks', emoji: '🔵', value: 8800, unit: 'monthly searches (K)' },
  { id: 'oreo', label: 'Oreo', subtitle: 'Sandwich cookie', category: 'Drinks & Snacks', emoji: '🍪', value: 5200, unit: 'monthly searches (K)' },
  { id: 'cheesecake', label: 'Cheesecake', subtitle: 'Creamy baked dessert', category: 'Drinks & Snacks', emoji: '🍰', value: 11300, unit: 'monthly searches (K)' },
  { id: 'tiramisu', label: 'Tiramisu', subtitle: 'Italian espresso dessert', category: 'Drinks & Snacks', emoji: '☕', value: 7100, unit: 'monthly searches (K)' },
  { id: 'mochi', label: 'Mochi', subtitle: 'Japanese rice cake', category: 'Drinks & Snacks', emoji: '🍡', value: 4300, unit: 'monthly searches (K)' },
  { id: 'croissant', label: 'Croissant', subtitle: 'Flaky French pastry', category: 'Drinks & Snacks', emoji: '🥐', value: 6500, unit: 'monthly searches (K)' },
  { id: 'pho', label: 'Pho', subtitle: 'Vietnamese noodle soup', category: 'Drinks & Snacks', emoji: '🍜', value: 9300, unit: 'monthly searches (K)' },
  { id: 'korean-bbq', label: 'Korean BBQ', subtitle: 'Tabletop grilled meats', category: 'Drinks & Snacks', emoji: '🥩', value: 6600, unit: 'monthly searches (K)' },
  { id: 'yoga', label: 'Yoga', subtitle: 'Mind & body practice', category: 'Hobbies & Lifestyle', emoji: '🧘', value: 23200, unit: 'monthly searches (K)' },
  { id: 'pilates', label: 'Pilates', subtitle: 'Core strength workout', category: 'Hobbies & Lifestyle', emoji: '🤸', value: 15900, unit: 'monthly searches (K)' },
  { id: 'crochet', label: 'Crochet', subtitle: 'Yarn needlecraft', category: 'Hobbies & Lifestyle', emoji: '🧶', value: 11600, unit: 'monthly searches (K)' },
  { id: 'origami', label: 'Origami', subtitle: 'Paper folding art', category: 'Hobbies & Lifestyle', emoji: '🦢', value: 5500, unit: 'monthly searches (K)' },
  { id: 'tattoos', label: 'Tattoos', subtitle: 'Body ink art', category: 'Hobbies & Lifestyle', emoji: '🐉', value: 30500, unit: 'monthly searches (K)' },
  { id: 'tarot-cards', label: 'Tarot Cards', subtitle: 'Fortune reading deck', category: 'Hobbies & Lifestyle', emoji: '🔮', value: 12600, unit: 'monthly searches (K)' },
  { id: 'astrology', label: 'Astrology', subtitle: 'Zodiac & birth charts', category: 'Hobbies & Lifestyle', emoji: '♈', value: 14700, unit: 'monthly searches (K)' },
  { id: 'camping', label: 'Camping', subtitle: 'Outdoor tent trips', category: 'Hobbies & Lifestyle', emoji: '⛺', value: 19100, unit: 'monthly searches (K)' },
  { id: 'karaoke', label: 'Karaoke', subtitle: 'Sing-along nightlife', category: 'Hobbies & Lifestyle', emoji: '🎤', value: 13900, unit: 'monthly searches (K)' },
  { id: 'monopoly', label: 'Monopoly', subtitle: 'Property board game', category: 'Board & Card Games', emoji: '🎩', value: 14400, unit: 'monthly searches (K)' },
  { id: 'uno', label: 'UNO', subtitle: 'Draw-four card game', category: 'Board & Card Games', emoji: '🃏', value: 15600, unit: 'monthly searches (K)' },
  { id: 'catan', label: 'Catan', subtitle: 'Resource trading board game', category: 'Board & Card Games', emoji: '🌾', value: 3600, unit: 'monthly searches (K)' },
  { id: 'dnd', label: 'Dungeons & Dragons', subtitle: 'Tabletop RPG', category: 'Board & Card Games', emoji: '🎲', value: 12200, unit: 'monthly searches (K)' },
  { id: 'mahjong', label: 'Mahjong', subtitle: 'Classic tile game', category: 'Board & Card Games', emoji: '🀄', value: 16500, unit: 'monthly searches (K)' },
  { id: 'sudoku', label: 'Sudoku', subtitle: '9×9 number puzzle', category: 'Board & Card Games', emoji: '🔢', value: 34500, unit: 'monthly searches (K)' },
  { id: 'rubiks-cube', label: "Rubik's Cube", subtitle: '3D twisty puzzle', category: 'Board & Card Games', emoji: '🧊', value: 7500, unit: 'monthly searches (K)' },
  { id: 'poker', label: 'Poker', subtitle: 'Texas Hold’em & cards', category: 'Board & Card Games', emoji: '♠️', value: 21800, unit: 'monthly searches (K)' },
  { id: 'blackjack', label: 'Blackjack', subtitle: 'Beat the dealer to 21', category: 'Board & Card Games', emoji: '🃏', value: 10800, unit: 'monthly searches (K)' },
  { id: 'greek-mythology', label: 'Greek Mythology', subtitle: 'Zeus & Olympus legends', category: 'Mythology', emoji: '⚡', value: 5800, unit: 'monthly searches (K)' },
  { id: 'zeus', label: 'Zeus', subtitle: 'King of the Greek gods', category: 'Mythology', emoji: '🌩️', value: 4500, unit: 'monthly searches (K)' },
  { id: 'dracula', label: 'Dracula', subtitle: 'Transylvanian vampire', category: 'Mythology', emoji: '🧛', value: 4250, unit: 'monthly searches (K)' },
  { id: 'medusa', label: 'Medusa', subtitle: 'Snake-haired Gorgon', category: 'Mythology', emoji: '🐍', value: 3800, unit: 'monthly searches (K)' },
  { id: 'seoul', label: 'Seoul', subtitle: 'South Korean capital', category: 'Places', emoji: '🇰🇷', value: 12500, unit: 'monthly searches (K)' },
  { id: 'kyoto', label: 'Kyoto', subtitle: 'Ancient temples of Japan', category: 'Places', emoji: '⛩️', value: 6450, unit: 'monthly searches (K)' },
  { id: 'toronto', label: 'Toronto', subtitle: 'Canada’s largest city', category: 'Places', emoji: '🍁', value: 22900, unit: 'monthly searches (K)' },
  { id: 'vancouver', label: 'Vancouver', subtitle: 'Pacific coast city', category: 'Places', emoji: '🌲', value: 14600, unit: 'monthly searches (K)' },
  { id: 'iceland', label: 'Iceland', subtitle: 'Land of fire & ice', category: 'Places', emoji: '🌋', value: 13500, unit: 'monthly searches (K)' },
  { id: 'new-york-city', label: 'New York City', subtitle: 'The Big Apple', category: 'Places', emoji: '🗽', value: 42000, unit: 'monthly searches (K)' },
  { id: 'ps5', label: 'PlayStation 5', subtitle: 'Sony game console', category: 'Tech', emoji: '🎮', value: 31200, unit: 'monthly searches (K)' },
  { id: 'steam-deck', label: 'Steam Deck', subtitle: 'Handheld gaming PC', category: 'Tech', emoji: '🕹️', value: 6750, unit: 'monthly searches (K)' },
  { id: 'airpods', label: 'AirPods', subtitle: 'Wireless earbuds', category: 'Tech', emoji: '🎧', value: 20400, unit: 'monthly searches (K)' },
  { id: 'wikipedia', label: 'Wikipedia', subtitle: 'Online encyclopedia', category: 'Tech', emoji: '📚', value: 71000, unit: 'monthly searches (K)' },
  { id: 'deadpool', label: 'Deadpool', subtitle: 'Merc with a Mouth', category: 'Movies & TV', emoji: '⚔️', value: 16100, unit: 'monthly searches (K)' },
  { id: 'iron-man', label: 'Iron Man', subtitle: 'Tony Stark / Avengers', category: 'Movies & TV', emoji: '🦾', value: 9900, unit: 'monthly searches (K)' },
  { id: 'squid-game', label: 'Squid Game', subtitle: 'Korean survival thriller', category: 'Movies & TV', emoji: '🔺', value: 17700, unit: 'monthly searches (K)' },
  { id: 'the-simpsons', label: 'The Simpsons', subtitle: 'Animated sitcom', category: 'Movies & TV', emoji: '🍩', value: 9500, unit: 'monthly searches (K)' },
  { id: 'spongebob', label: 'SpongeBob', subtitle: 'Bikini Bottom icon', category: 'Movies & TV', emoji: '🧽', value: 14300, unit: 'monthly searches (K)' },
  { id: 'mario', label: 'Super Mario', subtitle: 'Nintendo mascot', category: 'Gaming', emoji: '🍄', value: 20800, unit: 'monthly searches (K)' },
  { id: 'zelda', label: 'The Legend of Zelda', subtitle: 'Hyrule adventure series', category: 'Gaming', emoji: '🛡️', value: 10200, unit: 'monthly searches (K)' },
  { id: 'stardew-valley', label: 'Stardew Valley', subtitle: 'Cozy farming RPG', category: 'Gaming', emoji: '🌾', value: 12700, unit: 'monthly searches (K)' },
  { id: 'baldurs-gate-3', label: "Baldur's Gate 3", subtitle: 'Fantasy RPG hit', category: 'Gaming', emoji: '🐉', value: 11700, unit: 'monthly searches (K)' },
  { id: 'red-panda', label: 'Red Panda', subtitle: 'Fluffy Himalayan mammal', category: 'Animals', emoji: '🦊', value: 4950, unit: 'monthly searches (K)' },
  { id: 'axolotl', label: 'Axolotl', subtitle: 'Smiling amphibian', category: 'Animals', emoji: '🦎', value: 7200, unit: 'monthly searches (K)' },
  { id: 'orca', label: 'Killer Whale', subtitle: 'Ocean apex orca', category: 'Animals', emoji: '🐋', value: 3750, unit: 'monthly searches (K)' },
  { id: 'penguin', label: 'Penguin', subtitle: 'Flightless tuxedo bird', category: 'Animals', emoji: '🐧', value: 8600, unit: 'monthly searches (K)' },
  { id: 'billie-eilish', label: 'Billie Eilish', subtitle: 'Alt-pop singer', category: 'Music', emoji: '💚', value: 21200, unit: 'monthly searches (K)' },
  { id: 'the-weeknd', label: 'The Weeknd', subtitle: 'Canadian R&B superstar', category: 'Music', emoji: '🌃', value: 18100, unit: 'monthly searches (K)' },
  { id: 'sabrina-carpenter', label: 'Sabrina Carpenter', subtitle: 'Espresso pop star', category: 'Music', emoji: '💋', value: 23400, unit: 'monthly searches (K)' },
  { id: 'badminton', label: 'Badminton', subtitle: 'Shuttlecock racket sport', category: 'Sports', emoji: '🏸', value: 13100, unit: 'monthly searches (K)' },
  { id: 'tennis', label: 'Tennis', subtitle: 'Grand Slam sport', category: 'Sports', emoji: '🎾', value: 33500, unit: 'monthly searches (K)' },
  { id: 'golf', label: 'Golf', subtitle: '18-hole course sport', category: 'Sports', emoji: '⛳', value: 28500, unit: 'monthly searches (K)' },
];

/** Curated Wikipedia monthly article views (in thousands/month) — refreshed live via Wikimedia REST API when online! */
const WIKI_CURATED_POOL: readonly (HigherLowerItem & { wikiTitle: string })[] = [
  { id: 'wk-chatgpt', wikiTitle: 'ChatGPT', label: 'ChatGPT', subtitle: 'AI chatbot', category: 'Tech', emoji: '🤖', value: 2150, unit: 'monthly wiki views (K)' },
  { id: 'wk-taylor', wikiTitle: 'Taylor_Swift', label: 'Taylor Swift', subtitle: 'Singer-songwriter', category: 'Music', emoji: '🎤', value: 1920, unit: 'monthly wiki views (K)' },
  { id: 'wk-musk', wikiTitle: 'Elon_Musk', label: 'Elon Musk', subtitle: 'SpaceX & Tesla CEO', category: 'People', emoji: '🚀', value: 1750, unit: 'monthly wiki views (K)' },
  { id: 'wk-ronaldo', wikiTitle: 'Cristiano_Ronaldo', label: 'Cristiano Ronaldo', subtitle: 'Football icon', category: 'Sports', emoji: '⚽', value: 1640, unit: 'monthly wiki views (K)' },
  { id: 'wk-messi', wikiTitle: 'Lionel_Messi', label: 'Lionel Messi', subtitle: 'World Cup champion', category: 'Sports', emoji: '🏆', value: 1480, unit: 'monthly wiki views (K)' },
  { id: 'wk-minecraft', wikiTitle: 'Minecraft', label: 'Minecraft', subtitle: 'Best-selling game', category: 'Gaming', emoji: '⛏️', value: 980, unit: 'monthly wiki views (K)' },
  { id: 'wk-gta6', wikiTitle: 'Grand_Theft_Auto_VI', label: 'Grand Theft Auto VI', subtitle: 'Upcoming Rockstar epic', category: 'Gaming', emoji: '🌴', value: 1120, unit: 'monthly wiki views (K)' },
  { id: 'wk-onepiece', wikiTitle: 'One_Piece', label: 'One Piece', subtitle: 'Pirate manga & anime', category: 'Anime', emoji: '🏴‍☠️', value: 890, unit: 'monthly wiki views (K)' },
  { id: 'wk-pokemon', wikiTitle: 'Pokémon', label: 'Pokémon', subtitle: 'Media franchise', category: 'Gaming', emoji: '⚡', value: 760, unit: 'monthly wiki views (K)' },
  { id: 'wk-ww2', wikiTitle: 'World_War_II', label: 'World War II', subtitle: 'Global conflict', category: 'History', emoji: '📜', value: 1580, unit: 'monthly wiki views (K)' },
  { id: 'wk-roman', wikiTitle: 'Roman_Empire', label: 'Roman Empire', subtitle: 'Ancient civilization', category: 'History', emoji: '🏛️', value: 720, unit: 'monthly wiki views (K)' },
  { id: 'wk-titanic', wikiTitle: 'Titanic', label: 'RMS Titanic', subtitle: '1912 ocean liner', category: 'History', emoji: '🚢', value: 940, unit: 'monthly wiki views (K)' },
  { id: 'wk-einstein', wikiTitle: 'Albert_Einstein', label: 'Albert Einstein', subtitle: 'Relativity physicist', category: 'Science', emoji: '🧠', value: 680, unit: 'monthly wiki views (K)' },
  { id: 'wk-tesla', wikiTitle: 'Nikola_Tesla', label: 'Nikola Tesla', subtitle: 'AC inventor', category: 'Science', emoji: '⚡', value: 540, unit: 'monthly wiki views (K)' },
  { id: 'wk-blackhole', wikiTitle: 'Black_hole', label: 'Black Hole', subtitle: 'Spacetime singularity', category: 'Science', emoji: '🕳️', value: 490, unit: 'monthly wiki views (K)' },
  { id: 'wk-everest', wikiTitle: 'Mount_Everest', label: 'Mount Everest', subtitle: 'Tallest mountain', category: 'Geography', emoji: '🏔️', value: 610, unit: 'monthly wiki views (K)' },
  { id: 'wk-japan', wikiTitle: 'Japan', label: 'Japan', subtitle: 'Island nation', category: 'Countries', emoji: '🇯🇵', value: 1210, unit: 'monthly wiki views (K)' },
  { id: 'wk-canada', wikiTitle: 'Canada', label: 'Canada', subtitle: 'Great White North', category: 'Countries', emoji: '🍁', value: 1050, unit: 'monthly wiki views (K)' },
  { id: 'wk-edmonton', wikiTitle: 'Edmonton', label: 'Edmonton', subtitle: 'Alberta capital', category: 'Cities', emoji: '🏙️', value: 145, unit: 'monthly wiki views (K)' },
  { id: 'wk-lebron', wikiTitle: 'LeBron_James', label: 'LeBron James', subtitle: 'NBA all-time scorer', category: 'Sports', emoji: '🏀', value: 1180, unit: 'monthly wiki views (K)' },
  { id: 'wk-mcdavid', wikiTitle: 'Connor_McDavid', label: 'Connor McDavid', subtitle: 'Oilers superstar', category: 'Sports', emoji: '🏒', value: 240, unit: 'monthly wiki views (K)' },
  { id: 'wk-ohtani', wikiTitle: 'Shohei_Ohtani', label: 'Shohei Ohtani', subtitle: 'MLB two-way legend', category: 'Sports', emoji: '⚾', value: 780, unit: 'monthly wiki views (K)' },
  { id: 'wk-f1', wikiTitle: 'Formula_One', label: 'Formula One', subtitle: 'Grand Prix racing', category: 'Sports', emoji: '🏎️', value: 830, unit: 'monthly wiki views (K)' },
  { id: 'wk-kendrick', wikiTitle: 'Kendrick_Lamar', label: 'Kendrick Lamar', subtitle: 'Pulitzer-winning rapper', category: 'Music', emoji: '👑', value: 1320, unit: 'monthly wiki views (K)' },
  { id: 'wk-drake', wikiTitle: 'Drake_(musician)', label: 'Drake', subtitle: 'Toronto rapper', category: 'Music', emoji: '🦉', value: 1090, unit: 'monthly wiki views (K)' },
  { id: 'wk-cleopatra', wikiTitle: 'Cleopatra', label: 'Cleopatra', subtitle: 'Last Pharaoh of Egypt', category: 'History', emoji: '👑', value: 520, unit: 'monthly wiki views (K)' },
  { id: 'wk-chernobyl', wikiTitle: 'Chernobyl_disaster', label: 'Chernobyl Disaster', subtitle: '1986 nuclear event', category: 'History', emoji: '☢️', value: 460, unit: 'monthly wiki views (K)' },
  { id: 'wk-ghibli', wikiTitle: 'Studio_Ghibli', label: 'Studio Ghibli', subtitle: 'Anime film studio', category: 'Movies', emoji: '🍃', value: 410, unit: 'monthly wiki views (K)' },
  { id: 'wk-breakingbad', wikiTitle: 'Breaking_Bad', label: 'Breaking Bad', subtitle: 'Acclaimed TV drama', category: 'TV', emoji: '🧪', value: 640, unit: 'monthly wiki views (K)' },
  { id: 'wk-squidgame', wikiTitle: 'Squid_Game', label: 'Squid Game', subtitle: 'Netflix hit thriller', category: 'TV', emoji: '🔺', value: 870, unit: 'monthly wiki views (K)' },
  { id: 'wk-capybara', wikiTitle: 'Capybara', label: 'Capybara', subtitle: 'Chillest rodent', category: 'Animals', emoji: '🦫', value: 330, unit: 'monthly wiki views (K)' },
  { id: 'wk-axolotl', wikiTitle: 'Axolotl', label: 'Axolotl', subtitle: 'Regenerating salamander', category: 'Animals', emoji: '🦎', value: 295, unit: 'monthly wiki views (K)' },
  { id: 'wk-bitcoin', wikiTitle: 'Bitcoin', label: 'Bitcoin', subtitle: 'Digital currency', category: 'Finance', emoji: '🪙', value: 810, unit: 'monthly wiki views (K)' },
  { id: 'wk-chess', wikiTitle: 'Chess', label: 'Chess', subtitle: 'Ancient strategy game', category: 'Games', emoji: '♟️', value: 570, unit: 'monthly wiki views (K)' },
];

/** Curated World Countries population deck (in thousands) — refreshed live via REST Countries API when online! */
const COUNTRIES_CURATED_POOL: readonly HigherLowerItem[] = [
  { id: 'ct-india', label: 'India', subtitle: 'South Asia', category: 'Asia', emoji: '🇮🇳', value: 1428600, unit: 'population (K)' },
  { id: 'ct-china', label: 'China', subtitle: 'East Asia', category: 'Asia', emoji: '🇨🇳', value: 1411750, unit: 'population (K)' },
  { id: 'ct-usa', label: 'United States', subtitle: 'North America', category: 'Americas', emoji: '🇺🇸', value: 339990, unit: 'population (K)' },
  { id: 'ct-indonesia', label: 'Indonesia', subtitle: 'Southeast Asia', category: 'Asia', emoji: '🇮🇩', value: 277530, unit: 'population (K)' },
  { id: 'ct-brazil', label: 'Brazil', subtitle: 'South America', category: 'Americas', emoji: '🇧🇷', value: 216420, unit: 'population (K)' },
  { id: 'ct-nigeria', label: 'Nigeria', subtitle: 'West Africa', category: 'Africa', emoji: '🇳🇬', value: 223800, unit: 'population (K)' },
  { id: 'ct-mexico', label: 'Mexico', subtitle: 'North America', category: 'Americas', emoji: '🇲🇽', value: 128450, unit: 'population (K)' },
  { id: 'ct-japan', label: 'Japan', subtitle: 'East Asia', category: 'Asia', emoji: '🇯🇵', value: 123290, unit: 'population (K)' },
  { id: 'ct-philippines', label: 'Philippines', subtitle: 'Southeast Asia', category: 'Asia', emoji: '🇵🇭', value: 117340, unit: 'population (K)' },
  { id: 'ct-egypt', label: 'Egypt', subtitle: 'North Africa', category: 'Africa', emoji: '🇪🇬', value: 112720, unit: 'population (K)' },
  { id: 'ct-vietnam', label: 'Vietnam', subtitle: 'Southeast Asia', category: 'Asia', emoji: '🇻🇳', value: 98860, unit: 'population (K)' },
  { id: 'ct-turkey', label: 'Turkey', subtitle: 'Eurasia', category: 'Europe', emoji: '🇹🇷', value: 85810, unit: 'population (K)' },
  { id: 'ct-germany', label: 'Germany', subtitle: 'Central Europe', category: 'Europe', emoji: '🇩🇪', value: 83290, unit: 'population (K)' },
  { id: 'ct-thailand', label: 'Thailand', subtitle: 'Southeast Asia', category: 'Asia', emoji: '🇹🇭', value: 71800, unit: 'population (K)' },
  { id: 'ct-uk', label: 'United Kingdom', subtitle: 'Western Europe', category: 'Europe', emoji: '🇬🇧', value: 67730, unit: 'population (K)' },
  { id: 'ct-france', label: 'France', subtitle: 'Western Europe', category: 'Europe', emoji: '🇫🇷', value: 64750, unit: 'population (K)' },
  { id: 'ct-southafrica', label: 'South Africa', subtitle: 'Southern Africa', category: 'Africa', emoji: '🇿🇦', value: 60410, unit: 'population (K)' },
  { id: 'ct-italy', label: 'Italy', subtitle: 'Southern Europe', category: 'Europe', emoji: '🇮🇹', value: 58870, unit: 'population (K)' },
  { id: 'ct-colombia', label: 'Colombia', subtitle: 'South America', category: 'Americas', emoji: '🇨🇴', value: 52080, unit: 'population (K)' },
  { id: 'ct-southkorea', label: 'South Korea', subtitle: 'East Asia', category: 'Asia', emoji: '🇰🇷', value: 51780, unit: 'population (K)' },
  { id: 'ct-spain', label: 'Spain', subtitle: 'Southern Europe', category: 'Europe', emoji: '🇪🇸', value: 47520, unit: 'population (K)' },
  { id: 'ct-argentina', label: 'Argentina', subtitle: 'South America', category: 'Americas', emoji: '🇦🇷', value: 45770, unit: 'population (K)' },
  { id: 'ct-canada', label: 'Canada', subtitle: 'North America', category: 'Americas', emoji: '🇨🇦', value: 40770, unit: 'population (K)' },
  { id: 'ct-poland', label: 'Poland', subtitle: 'Central Europe', category: 'Europe', emoji: '🇵🇱', value: 36750, unit: 'population (K)' },
  { id: 'ct-morocco', label: 'Morocco', subtitle: 'North Africa', category: 'Africa', emoji: '🇲🇦', value: 37840, unit: 'population (K)' },
  { id: 'ct-peru', label: 'Peru', subtitle: 'South America', category: 'Americas', emoji: '🇵🇪', value: 34350, unit: 'population (K)' },
  { id: 'ct-malaysia', label: 'Malaysia', subtitle: 'Southeast Asia', category: 'Asia', emoji: '🇲🇾', value: 34310, unit: 'population (K)' },
  { id: 'ct-australia', label: 'Australia', subtitle: 'Oceania', category: 'Oceania', emoji: '🇦🇺', value: 26640, unit: 'population (K)' },
  { id: 'ct-taiwan', label: 'Taiwan', subtitle: 'East Asia', category: 'Asia', emoji: '🇹🇼', value: 23920, unit: 'population (K)' },
  { id: 'ct-chile', label: 'Chile', subtitle: 'South America', category: 'Americas', emoji: '🇨🇱', value: 19630, unit: 'population (K)' },
  { id: 'ct-netherlands', label: 'Netherlands', subtitle: 'Western Europe', category: 'Europe', emoji: '🇳🇱', value: 17620, unit: 'population (K)' },
  { id: 'ct-belgium', label: 'Belgium', subtitle: 'Western Europe', category: 'Europe', emoji: '🇧🇪', value: 11680, unit: 'population (K)' },
  { id: 'ct-sweden', label: 'Sweden', subtitle: 'Northern Europe', category: 'Europe', emoji: '🇸🇪', value: 10610, unit: 'population (K)' },
  { id: 'ct-greece', label: 'Greece', subtitle: 'Southern Europe', category: 'Europe', emoji: '🇬🇷', value: 10340, unit: 'population (K)' },
  { id: 'ct-portugal', label: 'Portugal', subtitle: 'Southern Europe', category: 'Europe', emoji: '🇵🇹', value: 10250, unit: 'population (K)' },
  { id: 'ct-switzerland', label: 'Switzerland', subtitle: 'Central Europe', category: 'Europe', emoji: '🇨🇭', value: 8850, unit: 'population (K)' },
  { id: 'ct-singapore', label: 'Singapore', subtitle: 'Southeast Asia', category: 'Asia', emoji: '🇸🇬', value: 6010, unit: 'population (K)' },
  { id: 'ct-norway', label: 'Norway', subtitle: 'Northern Europe', category: 'Europe', emoji: '🇳🇴', value: 5510, unit: 'population (K)' },
  { id: 'ct-newzealand', label: 'New Zealand', subtitle: 'Oceania', category: 'Oceania', emoji: '🇳🇿', value: 5230, unit: 'population (K)' },
  { id: 'ct-ireland', label: 'Ireland', subtitle: 'Western Europe', category: 'Europe', emoji: '🇮🇪', value: 5150, unit: 'population (K)' },
  { id: 'ct-iceland', label: 'Iceland', subtitle: 'North Atlantic', category: 'Europe', emoji: '🇮🇸', value: 388, unit: 'population (K)' },
];

let liveCountriesCache: HigherLowerItem[] | null = null;
let liveWikiCache: HigherLowerItem[] | null = null;

async function refreshCountriesCache(): Promise<HigherLowerItem[] | null> {
  if (liveCountriesCache) return liveCountriesCache;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return null;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      'https://restcountries.com/v3.1/all?fields=name,population,region,flag,cca3',
      { signal: controller.signal }
    );
    clearTimeout(t);
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      cca3?: string;
      name?: { common?: string };
      population?: number;
      region?: string;
      flag?: string;
    }>;
    const parsed: HigherLowerItem[] = rows
      .filter((r) => r.name?.common && (r.population ?? 0) >= 300_000)
      .map((r) => ({
        id: `rc-${(r.cca3 ?? r.name!.common!).toLowerCase()}`,
        label: r.name!.common!,
        subtitle: r.region || 'World',
        category: r.region || 'World',
        emoji: r.flag || '🌍',
        value: Math.round((r.population ?? 0) / 1000),
        unit: 'population (K)',
      }));
    if (parsed.length >= 30) {
      liveCountriesCache = parsed;
      return parsed;
    }
  } catch {
    // Fallback to curated
  }
  return null;
}

async function refreshWikiCache(): Promise<HigherLowerItem[] | null> {
  if (liveWikiCache) return liveWikiCache;
  if (process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT) return null;
  try {
    // Fetch live 30-day pageviews for a sample of Wikipedia topics via Wikimedia REST API (free, no key!)
    const now = new Date();
    const end = new Date(now.getTime() - 2 * 86400_000);
    const start = new Date(end.getTime() - 30 * 86400_000);
    const fmt = (d: Date) =>
      `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
    const range = `${fmt(start)}/${fmt(end)}`;
    const sample = WIKI_CURATED_POOL.slice(0, 18);
    const results = await Promise.allSettled(
      sample.map(async (item) => {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 3000);
        const res = await fetch(
          `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(item.wikiTitle)}/monthly/${range}`,
          { signal: controller.signal, headers: { 'User-Agent': 'FriendsBoxPartyGame/1.0' } }
        );
        clearTimeout(t);
        if (!res.ok) return null;
        const json = (await res.json()) as { items?: Array<{ views?: number }> };
        const total = (json.items ?? []).reduce((s, it) => s + (it.views ?? 0), 0);
        if (total < 1000) return null;
        return { ...item, value: Math.round(total / 1000) } as HigherLowerItem;
      })
    );
    const updated = results
      .filter((r): r is PromiseFulfilledResult<HigherLowerItem | null> => r.status === 'fulfilled')
      .map((r) => r.value)
      .filter((v): v is HigherLowerItem => v !== null);
    if (updated.length >= 10) {
      const updatedMap = new Map(updated.map((u) => [u.id, u]));
      liveWikiCache = WIKI_CURATED_POOL.map((item) => updatedMap.get(item.id) ?? item);
      return liveWikiCache;
    }
  } catch {
    // Fallback to curated
  }
  return null;
}

/**
 * Builds an unpredictable, tense sequence of Higher-or-Lower pairs:
 * - Starts in the rich mid-tier band (avoiding obvious 1B / 900K outliers on Round 1).
 * - Prefers close-call ratios (0.45x–2.2x, widening gracefully if needed) so every round is a real debate.
 * - Crosses categories between consecutive cards and gently balances higher vs. lower turns.
 */
function buildUnpredictableSequence(
  pool: readonly HigherLowerItem[],
  length: number,
  rng: () => number
): HigherLowerItem[] {
  const used = new Set<string>();
  const pickRandom = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  // Start somewhere in the juicy middle (3M–35M monthly searches)
  const starters = pool.filter((item) => item.value >= 3000 && item.value <= 35000);
  const first = pickRandom(starters.length > 0 ? starters : [...pool]);
  used.add(first.id);
  const seq: HigherLowerItem[] = [first];

  let higherCount = 0;
  let lowerCount = 0;

  while (seq.length < length) {
    const prev = seq[seq.length - 1];
    const remaining = pool.filter((item) => !used.has(item.id) && item.value !== prev.value);
    if (remaining.length === 0) break;

    // Decide desired direction: steer back from extremes, otherwise slight bias against long streaks
    let preferDir: 'higher' | 'lower';
    if (prev.value > 55000) {
      preferDir = 'lower';
    } else if (prev.value < 3200) {
      preferDir = 'higher';
    } else if (higherCount - lowerCount >= 2) {
      preferDir = 'lower';
    } else if (lowerCount - higherCount >= 2) {
      preferDir = 'higher';
    } else {
      preferDir = rng() < 0.5 ? 'higher' : 'lower';
    }

    const matchesDir = (item: HigherLowerItem) =>
      preferDir === 'higher' ? item.value > prev.value : item.value < prev.value;

    // Progressive ratio bands: super-close calls first!
    const bands: Array<[number, number]> = [
      [0.52, 1.95], // nail-biting close call!
      [0.36, 2.75], // tough but fair
      [0.22, 4.5],  // broader surprise
    ];

    let picked: HigherLowerItem | null = null;
    for (const [minR, maxR] of bands) {
      const inBand = remaining.filter((item) => {
        const ratio = item.value / prev.value;
        return ratio >= minR && ratio <= maxR;
      });
      const crossCatDir = inBand.filter((i) => i.category !== prev.category && matchesDir(i));
      if (crossCatDir.length > 0) {
        picked = pickRandom(crossCatDir);
        break;
      }
      const sameDir = inBand.filter(matchesDir);
      if (sameDir.length > 0) {
        picked = pickRandom(sameDir);
        break;
      }
      const crossCat = inBand.filter((i) => i.category !== prev.category);
      if (crossCat.length > 0) {
        picked = pickRandom(crossCat);
        break;
      }
      if (inBand.length > 0) {
        picked = pickRandom(inBand);
        break;
      }
    }

    if (!picked) {
      picked = pickRandom(remaining);
    }

    if (picked.value > prev.value) higherCount++;
    else lowerCount++;

    used.add(picked.id);
    seq.push(picked);
  }

  return seq;
}

export class HigherLowerGame implements ManagedMinigameEngine {
  readonly kind = 'higher-lower' as const;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly onStateChange?: () => void;
  private readonly timerMultiplier: number;
  private readonly players = new Map<string, HigherLowerPlayerState>();
  private deck: HigherLowerDeck = 'searches';
  private dataSource: 'live' | 'curated' = 'curated';
  private sequence: HigherLowerItem[] = [];

  private phase: HigherLowerState['phase'] = 'countdown';
  private roundIndex = 0;
  private phaseStartedAt = 0;
  private phaseEndsAt = 0;
  private phaseDurationMs = 0;
  private winnerIds: string[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pendingNext: (() => void) | null = null;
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
        bestStreak: 0,
        lockedChoice: null,
        lastCorrect: null,
        lastPoints: 0,
      });
    }

    this.initDeck('searches');
    // Warm live Wikipedia & REST Countries caches silently in background
    void refreshCountriesCache();
    void refreshWikiCache();
  }

  private initDeck(deck: HigherLowerDeck): void {
    this.clearTimer();
    this.deck = deck;
    this.roundIndex = 0;
    this.winnerIds = [];
    for (const p of this.players.values()) {
      p.score = 0;
      p.streak = 0;
      p.bestStreak = 0;
      p.lockedChoice = null;
      p.lastCorrect = null;
      p.lastPoints = 0;
    }

    let pool: readonly HigherLowerItem[] = HIGHER_LOWER_POOL;
    this.dataSource = 'curated';
    if (deck === 'wiki') {
      if (liveWikiCache) {
        pool = liveWikiCache;
        this.dataSource = 'live';
      } else {
        pool = WIKI_CURATED_POOL;
        void refreshWikiCache();
      }
    } else if (deck === 'countries') {
      if (liveCountriesCache) {
        pool = liveCountriesCache;
        this.dataSource = 'live';
      } else {
        pool = COUNTRIES_CURATED_POOL;
        void refreshCountriesCache();
      }
    }

    this.sequence = buildUnpredictableSequence(pool, TOTAL_ROUNDS + 1, this.rng);
    this.phase = 'countdown';
    this.schedule(2400, () => this.startRound(0));
    this.emit();
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pendingNext = null;
  }

  private schedule(ms: number, fn: () => void): void {
    this.clearTimer();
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
    this.clearTimer();
    next?.();
  }

  private emit(): void {
    if (!this.disposed) this.onStateChange?.();
  }

  private startRound(idx: number): void {
    this.roundIndex = idx;
    this.phase = 'choosing';
    for (const p of this.players.values()) {
      p.lockedChoice = null;
      p.lastCorrect = null;
      p.lastPoints = 0;
    }
    this.schedule(Math.round(9500 * this.timerMultiplier), () => this.finishRound());
    this.emit();
  }

  private finishRound(): void {
    this.clearTimer();
    const left = this.sequence[this.roundIndex];
    const right = this.sequence[this.roundIndex + 1];
    const correct: 'higher' | 'lower' = right.value >= left.value ? 'higher' : 'lower';

    for (const p of this.players.values()) {
      const ok = p.lockedChoice === correct;
      p.lastCorrect = ok;
      if (ok) {
        p.streak += 1;
        p.bestStreak = Math.max(p.bestStreak, p.streak);
        p.lastPoints = 100 + (p.streak - 1) * 50;
        p.score += p.lastPoints;
      } else {
        p.streak = 0;
        p.lastPoints = 0;
      }
    }

    this.phase = 'round_result';
    this.schedule(3600, () => {
      if (this.roundIndex + 1 < TOTAL_ROUNDS) {
        this.startRound(this.roundIndex + 1);
      } else {
        this.finishGame();
      }
    });
    this.emit();
  }

  private finishGame(): void {
    this.clearTimer();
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

  private getSortedPlayers(): HigherLowerPlayerState[] {
    return Array.from(this.players.values())
      .map((p) => ({ ...p }))
      .sort(
        (a, b) =>
          b.score - a.score || b.bestStreak - a.bestStreak || a.name.localeCompare(b.name)
      );
  }

  handleAction(
    playerId: string | null,
    isHostOrVip: boolean,
    action: string,
    data?: Record<string, unknown>
  ): { ok: true; data?: Record<string, unknown> } | { ok: false; error: string } {
    if (action === 'set_deck') {
      if (!isHostOrVip) return { ok: false, error: 'Only Host or VIP can switch stat decks.' };
      const next: HigherLowerDeck =
        data?.deck === 'wiki' || data?.deck === 'countries' ? data.deck : 'searches';
      this.initDeck(next);
      return { ok: true, data: { deck: next } };
    }
    if (action !== 'choose') return { ok: false, error: 'Unknown action.' };
    if (!playerId) return { ok: false, error: 'Player required.' };
    if (this.phase !== 'choosing') return { ok: false, error: 'Choices are locked.' };

    const player = this.players.get(playerId);
    if (!player) return { ok: false, error: 'Player not in match.' };
    if (player.lockedChoice) return { ok: false, error: 'Already locked in.' };

    const choice = data?.choice === 'higher' ? 'higher' : data?.choice === 'lower' ? 'lower' : null;
    if (!choice) return { ok: false, error: 'Pick higher or lower.' };

    player.lockedChoice = choice;
    const active = Array.from(this.players.values()).filter((p) => p.connected);
    if (active.length > 0 && active.every((p) => p.lockedChoice !== null)) {
      this.finishRound();
    } else {
      this.emit();
    }
    return { ok: true };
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

  getState(): HigherLowerState {
    const left = this.sequence[this.roundIndex] ?? null;
    const right = this.sequence[this.roundIndex + 1] ?? null;
    const reveal = this.phase === 'round_result' || this.phase === 'game_over';
    return {
      phase: this.phase,
      deck: this.deck,
      dataSource: this.dataSource,
      roundNumber: this.roundIndex + 1,
      totalRounds: TOTAL_ROUNDS,
      leftItem: left,
      rightItem: right ? { ...right, value: reveal ? right.value : null } : null,
      correctAnswer:
        reveal && left && right ? (right.value >= left.value ? 'higher' : 'lower') : null,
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
      winningDetail: top ? `${top.score.toLocaleString()} pts (${top.bestStreak} streak)` : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.clearTimer();
  }
}
