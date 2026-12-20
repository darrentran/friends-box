import type { EdmontonLandmarkPublic } from '@friends-box/shared';

export interface EdmontonLandmark extends EdmontonLandmarkPublic {
  lat: number;
  lng: number;
}

/**
 * Curated Edmonton, Alberta landmarks with verified GPS coordinates.
 * Easy to extend with custom local spots, high schools, or favorite restaurants!
 */
export const EDMONTON_LANDMARKS: readonly EdmontonLandmark[] = [
  // ---- Malls & Markets ----
  {
    id: 'wem',
    name: 'West Edmonton Mall',
    category: 'Malls & Markets',
    hint: 'Massive mall on the west end with Galaxyland and World Waterpark',
    lat: 53.5228,
    lng: -113.6231,
  },
  {
    id: 'southgate',
    name: 'Southgate Centre',
    category: 'Malls & Markets',
    hint: 'Major southside shopping centre along 111 Street & Whitemud',
    lat: 53.4856,
    lng: -113.5136,
  },
  {
    id: 'kingsway',
    name: 'Kingsway Mall',
    category: 'Malls & Markets',
    hint: 'North-central mall near the Royal Alexandra Hospital',
    lat: 53.5617,
    lng: -113.5056,
  },
  {
    id: 'londonderry',
    name: 'Londonderry Mall',
    category: 'Malls & Markets',
    hint: 'Northeast shopping centre on 137 Avenue & 66 Street',
    lat: 53.6019,
    lng: -113.4456,
  },
  {
    id: 'mill-woods-tc',
    name: 'Mill Woods Town Centre',
    category: 'Malls & Markets',
    hint: 'Southeast hub at the Valley Line LRT terminus',
    lat: 53.4561,
    lng: -113.4311,
  },
  {
    id: 'bonnie-doon',
    name: 'Bonnie Doon Shopping Centre',
    category: 'Malls & Markets',
    hint: 'South-central mall along 82 Avenue & 83 Street',
    lat: 53.5210,
    lng: -113.4572,
  },
  {
    id: 'strathcona-market',
    name: "Old Strathcona Farmers' Market",
    category: 'Malls & Markets',
    hint: 'Historic Saturday market just off Whyte Avenue',
    lat: 53.5194,
    lng: -113.4957,
  },

  // ---- Sports & Rec ----
  {
    id: 'rogers-place',
    name: 'Rogers Place',
    category: 'Sports & Rec',
    hint: 'Home of the Edmonton Oilers in the Ice District',
    lat: 53.5469,
    lng: -113.4978,
  },
  {
    id: 'commonwealth',
    name: 'Commonwealth Stadium',
    category: 'Sports & Rec',
    hint: 'Open-air stadium just northeast of downtown',
    lat: 53.5583,
    lng: -113.4750,
  },
  {
    id: 'kinsmen',
    name: 'Kinsmen Sports Centre',
    category: 'Sports & Rec',
    hint: 'River Valley athletic complex by the Walterdale Hill',
    lat: 53.5262,
    lng: -113.5066,
  },
  {
    id: 'snow-valley',
    name: 'Snow Valley Ski Club',
    category: 'Sports & Rec',
    hint: 'Whitemud Creek ski hill in southwest Edmonton',
    lat: 53.4842,
    lng: -113.5556,
  },
  {
    id: 'terwillegar-rec',
    name: 'Terwillegar Rec Centre',
    category: 'Sports & Rec',
    hint: 'Large southwest recreation centre near Rabbit Hill Road',
    lat: 53.4445,
    lng: -113.5706,
  },
  {
    id: 'clareview-rec',
    name: 'Clareview Rec Centre',
    category: 'Sports & Rec',
    hint: 'Northeast community recreation centre near 139 Ave & 38 St',
    lat: 53.6022,
    lng: -113.4033,
  },

  // ---- Parks & River Valley ----
  {
    id: 'muttart',
    name: 'Muttart Conservatory',
    category: 'Parks & River Valley',
    hint: 'Four iconic glass pyramids in the River Valley',
    lat: 53.5352,
    lng: -113.4765,
  },
  {
    id: 'fort-edmonton',
    name: 'Fort Edmonton Park',
    category: 'Parks & River Valley',
    hint: 'Living history park nestled in a bend of the river',
    lat: 53.5014,
    lng: -113.5811,
  },
  {
    id: 'valley-zoo',
    name: 'Edmonton Valley Zoo',
    category: 'Parks & River Valley',
    hint: 'Riverfront zoo in Laurier Park along Buena Vista Road',
    lat: 53.5114,
    lng: -113.5539,
  },
  {
    id: 'hawrelak',
    name: 'William Hawrelak Park',
    category: 'Parks & River Valley',
    hint: 'River Valley festival park across from the U of A',
    lat: 53.5281,
    lng: -113.5475,
  },
  {
    id: 'rundle-park',
    name: 'Rundle Park',
    category: 'Parks & River Valley',
    hint: 'East-side River Valley park with paddleboats and golf',
    lat: 53.5552,
    lng: -113.3883,
  },

  // ---- Campuses & Culture ----
  {
    id: 'u-of-a',
    name: 'University of Alberta (North Campus)',
    category: 'Campuses & Culture',
    hint: 'Main university campus on the south side of the river',
    lat: 53.5268,
    lng: -113.5245,
  },
  {
    id: 'nait',
    name: 'NAIT Main Campus',
    category: 'Campuses & Culture',
    hint: 'Polytechnic campus along Princess Elizabeth Avenue',
    lat: 53.5696,
    lng: -113.5032,
  },
  {
    id: 'macewan',
    name: 'MacEwan University',
    category: 'Campuses & Culture',
    hint: 'Downtown campus stretching along 104 Avenue',
    lat: 53.5471,
    lng: -113.5042,
  },
  {
    id: 'telus-world-science',
    name: 'TELUS World of Science',
    category: 'Campuses & Culture',
    hint: 'Science centre & IMAX theatre in Coronation Park',
    lat: 53.5612,
    lng: -113.5636,
  },
  {
    id: 'royal-alberta-museum',
    name: 'Royal Alberta Museum',
    category: 'Campuses & Culture',
    hint: 'Provincial museum in downtown Edmonton on 103A Ave',
    lat: 53.5471,
    lng: -113.4889,
  },
  {
    id: 'aga',
    name: 'Art Gallery of Alberta',
    category: 'Campuses & Culture',
    hint: 'Swirling stainless-steel gallery on Churchill Square',
    lat: 53.5449,
    lng: -113.4887,
  },

  // ---- Bridges & Civic ----
  {
    id: 'legislature',
    name: 'Alberta Legislature Building',
    category: 'Bridges & Civic',
    hint: 'Domed provincial capitol overlooking the River Valley',
    lat: 53.5337,
    lng: -113.5066,
  },
  {
    id: 'city-hall',
    name: 'Edmonton City Hall',
    category: 'Bridges & Civic',
    hint: 'Glass pyramid civic hall facing Sir Winston Churchill Square',
    lat: 53.5456,
    lng: -113.4901,
  },
  {
    id: 'walterdale-bridge',
    name: 'Walterdale Bridge',
    category: 'Bridges & Civic',
    hint: 'White twin-arch signature bridge crossing the North Saskatchewan',
    lat: 53.5286,
    lng: -113.5020,
  },
  {
    id: 'high-level-bridge',
    name: 'High Level Bridge',
    category: 'Bridges & Civic',
    hint: 'Historic two-deck steel bridge lit up with LEDs',
    lat: 53.5306,
    lng: -113.5107,
  },

  // ---- High Schools ----
  {
    id: 'hs-harry-ainlay',
    name: 'Harry Ainlay High School',
    category: 'High Schools',
    hint: 'Large southside high school just south of Southgate Centre',
    lat: 53.4797,
    lng: -113.5183,
  },
  {
    id: 'hs-strathcona',
    name: 'Strathcona High School (Scona)',
    category: 'High Schools',
    hint: 'Historic southside high school near 104 Street & 72 Avenue',
    lat: 53.5089,
    lng: -113.4992,
  },
  {
    id: 'hs-ross-sheppard',
    name: 'Ross Sheppard High School',
    category: 'High Schools',
    hint: 'West-central high school right next to Coronation Park',
    lat: 53.5597,
    lng: -113.5578,
  },
  {
    id: 'hs-lillian-osborne',
    name: 'Lillian Osborne High School',
    category: 'High Schools',
    hint: 'Southwest high school beside Terwillegar Rec Centre',
    lat: 53.4575,
    lng: -113.5795,
  },
  {
    id: 'hs-jasper-place',
    name: 'Jasper Place High School',
    category: 'High Schools',
    hint: 'West-end high school near West Edmonton Mall & 163 Street',
    lat: 53.5253,
    lng: -113.6042,
  },
  {
    id: 'hs-old-scona',
    name: 'Old Scona Academic High School',
    category: 'High Schools',
    hint: 'Brick academic high school just north of Whyte Avenue',
    lat: 53.5197,
    lng: -113.5019,
  },
  {
    id: 'hs-victoria-arts',
    name: 'Victoria School of the Arts',
    category: 'High Schools',
    hint: 'Arts high school near Kingsway & downtown on 108 Avenue',
    lat: 53.5545,
    lng: -113.4965,
  },
  {
    id: 'hs-archbishop-macdonald',
    name: 'Archbishop MacDonald High School',
    category: 'High Schools',
    hint: 'West-central Catholic high school on 142 Street & 109 Avenue',
    lat: 53.5528,
    lng: -113.5669,
  },
  {
    id: 'hs-mcnally',
    name: 'McNally High School',
    category: 'High Schools',
    hint: 'East-central high school overlooking the River Valley in Forest Heights',
    lat: 53.5484,
    lng: -113.4589,
  },
  {
    id: 'hs-me-lazerte',
    name: 'M.E. LaZerte High School',
    category: 'High Schools',
    hint: 'Northside high school right by Londonderry Mall',
    lat: 53.6060,
    lng: -113.4445,
  },

  // ---- Restaurants & Bars ----
  {
    id: 'food-highlevel-diner',
    name: 'Highlevel Diner',
    category: 'Restaurants & Bars',
    hint: 'Classic Garneau diner famous for cinnamon buns near the U of A',
    lat: 53.5239,
    lng: -113.5127,
  },
  {
    id: 'food-duchess',
    name: 'Duchess Bake Shop',
    category: 'Restaurants & Bars',
    hint: 'Beloved French bakery on 124 Street in Westmount',
    lat: 53.5515,
    lng: -113.5362,
  },
  {
    id: 'food-campio',
    name: 'Campio Brewing Co.',
    category: 'Restaurants & Bars',
    hint: 'Downtown craft brewery & Detroit-style pizza near Rogers Place',
    lat: 53.5442,
    lng: -113.5008,
  },
  {
    id: 'food-el-cortez',
    name: 'El Cortez Mexican Kitchen',
    category: 'Restaurants & Bars',
    hint: 'Tequila bar & tacos right off Whyte Ave on Gateway Blvd',
    lat: 53.5187,
    lng: -113.4897,
  },
  {
    id: 'food-obyrnes',
    name: "O'Byrne's Irish Pub",
    category: 'Restaurants & Bars',
    hint: 'Classic Irish pub right in the heart of Whyte Avenue',
    lat: 53.5185,
    lng: -113.4976,
  },
  {
    id: 'food-beercade',
    name: 'Beercade',
    category: 'Restaurants & Bars',
    hint: 'Arcade bar & late-night hangout on Whyte Avenue',
    lat: 53.5186,
    lng: -113.4988,
  },
  {
    id: 'food-rge-rd',
    name: 'RGE RD',
    category: 'Restaurants & Bars',
    hint: 'Acclaimed wood-fired Alberta restaurant off 124 Street',
    lat: 53.5507,
    lng: -113.5338,
  },
  {
    id: 'food-craft',
    name: 'CRAFT Beer Market',
    category: 'Restaurants & Bars',
    hint: 'Huge downtown taproom & rooftop patio on Rice Howard Way',
    lat: 53.5421,
    lng: -113.4913,
  },
  {
    id: 'food-next-act',
    name: 'The Next Act Pub',
    category: 'Restaurants & Bars',
    hint: 'Old Strathcona pub famous for burgers on 104 Street',
    lat: 53.5188,
    lng: -113.4979,
  },
  {
    id: 'food-meat',
    name: 'MEAT',
    category: 'Restaurants & Bars',
    hint: 'Smokehouse BBQ spot right next to Next Act in Old Strathcona',
    lat: 53.5187,
    lng: -113.4978,
  },
  {
    id: 'food-biera',
    name: 'Biera (Ritchie Market)',
    category: 'Restaurants & Bars',
    hint: 'Wood-fired kitchen & Blind Enthusiasm brewery in Ritchie',
    lat: 53.5125,
    lng: -113.4764,
  },
  {
    id: 'food-pint-whyte',
    name: 'The Pint Off Whyte',
    category: 'Restaurants & Bars',
    hint: 'Lively sports bar & wings spot on 104 Street just south of Whyte',
    lat: 53.5170,
    lng: -113.4979,
  },

  // ---- Chinatown ----
  {
    id: 'ct-lucky-97',
    name: 'Lucky 97 Supermarket',
    category: 'Chinatown',
    hint: 'Iconic Asian grocery store & bakery on 97 Street in Chinatown',
    lat: 53.5523,
    lng: -113.4891,
  },
  {
    id: 'ct-double-greeting',
    name: 'Double Greeting Won Ton House',
    category: 'Chinatown',
    hint: 'Legendary late-night wonton noodle house on 96 Street',
    lat: 53.5475,
    lng: -113.4871,
  },
  {
    id: 'ct-king-noodle',
    name: 'King Noodle House Pho Hoang',
    category: 'Chinatown',
    hint: 'Cash-only Chinatown pho institution on 97 Street',
    lat: 53.5506,
    lng: -113.4886,
  },
  {
    id: 'ct-van-loc',
    name: 'Van Loc',
    category: 'Chinatown',
    hint: 'Famous banh mi Vietnamese sub shop on 98 Street',
    lat: 53.5512,
    lng: -113.4907,
  },
  {
    id: 'ct-shan-shan',
    name: 'Shan Shan Bakery',
    category: 'Chinatown',
    hint: 'Classic Chinese bakery for buns and pastries on 97 Street',
    lat: 53.5498,
    lng: -113.4889,
  },

  // ---- Hot Pot ----
  {
    id: 'hp-chinese-hot-pot-buffet',
    name: 'Chinese Hot Pot Buffet',
    category: 'Hot Pot',
    hint: 'Spacious all-you-can-eat Chongqing hot pot on Calgary Trail',
    lat: 53.4915,
    lng: -113.4970,
  },
  {
    id: 'hp-liuyishou',
    name: 'Liuyishou Hotpot',
    category: 'Hot Pot',
    hint: 'Sichuan hot pot restaurant inside Pacific Mall in Chinatown',
    lat: 53.5491,
    lng: -113.4887,
  },
  {
    id: 'hp-97-hotpot',
    name: '97 Hotpot',
    category: 'Hot Pot',
    hint: 'Chinatown hot pot spot right along 97 Street',
    lat: 53.5516,
    lng: -113.4908,
  },
  {
    id: 'hp-chili-hot-pot',
    name: 'Chili Hot Pot',
    category: 'Hot Pot',
    hint: 'All-you-can-eat hot pot on 104 Street near 72 Avenue',
    lat: 53.5089,
    lng: -113.4973,
  },
  {
    id: 'hp-shoo-loong-kan',
    name: 'Shoo Loong Kan Hot Pot',
    category: 'Hot Pot',
    hint: 'Traditional Sichuan hot pot inside West Edmonton Mall',
    lat: 53.5226,
    lng: -113.6231,
  },

  // ---- Volleyball & Pickleball ----
  {
    id: 'vb-saville',
    name: 'Saville Community Sports Centre (GO Centre)',
    category: 'Volleyball & Pickleball',
    hint: 'U of A South Campus complex & Edmonton Volleyball Centre courts',
    lat: 53.5021,
    lng: -113.5317,
  },
  {
    id: 'vb-evp-south',
    name: 'Edmonton Volleyball & Pickleball Center (South)',
    category: 'Volleyball & Pickleball',
    hint: 'Original indoor volleyball & pickleball center on 45 Ave NW',
    lat: 53.4842,
    lng: -113.4681,
  },
  {
    id: 'vb-evp-west',
    name: 'Edmonton Volleyball & Pickleball Center (West)',
    category: 'Volleyball & Pickleball',
    hint: 'West-end indoor pickleball & volleyball facility on 170 Street',
    lat: 53.5422,
    lng: -113.6208,
  },
  {
    id: 'vb-center-north',
    name: 'The Center Sports Complex (North)',
    category: 'Volleyball & Pickleball',
    hint: 'North-end volleyball, pickleball & turf complex in St. Albert',
    lat: 53.6335,
    lng: -113.6281,
  },

  // ---- Ramen ----
  {
    id: 'ramen-tokiwa',
    name: 'Tokiwa Ramen',
    category: 'Ramen',
    hint: 'Cult-favourite small-batch ramen shop in the Brewery District',
    lat: 53.5474,
    lng: -113.5279,
  },
  {
    id: 'ramen-kazoku',
    name: 'Kazoku Ramen',
    category: 'Ramen',
    hint: 'West-end ramen house along 100 Avenue near 165 Street',
    lat: 53.5397,
    lng: -113.6071,
  },
  {
    id: 'ramen-misoya',
    name: 'Ramen Misoya',
    category: 'Ramen',
    hint: 'Miso-focused Japanese ramen bar on downtown 104 Street',
    lat: 53.5421,
    lng: -113.4995,
  },
  {
    id: 'ramen-menya-mori',
    name: 'Menya Mori',
    category: 'Ramen',
    hint: 'Handcrafted ramen shop along 124 Street in Westmount',
    lat: 53.5460,
    lng: -113.5364,
  },
  {
    id: 'ramen-nomiya',
    name: 'Nomiya (Calgary Trail)',
    category: 'Ramen',
    hint: 'Southside Japanese ramen & sushi spot on Calgary Trail',
    lat: 53.4720,
    lng: -113.4951,
  },
  {
    id: 'ramen-dorinku-tokyo',
    name: 'Dorinku Tokyo',
    category: 'Ramen',
    hint: 'Japanese street food & ramen izakaya right on Whyte Avenue',
    lat: 53.5179,
    lng: -113.4940,
  },
  {
    id: 'ramen-jinya',
    name: 'JINYA Ramen Bar',
    category: 'Ramen',
    hint: 'Slow-simmered tonkotsu ramen bar on downtown 109 Street',
    lat: 53.5434,
    lng: -113.5074,
  },

  // ---- Ice Cream ----
  {
    id: 'ic-kind-ritchie',
    name: 'Kind Ice Cream (Ritchie)',
    category: 'Ice Cream',
    hint: 'Beloved small-batch ice cream scoop shop on 76 Avenue in Ritchie',
    lat: 53.5125,
    lng: -113.4761,
  },
  {
    id: 'ic-kind-highlands',
    name: 'Kind Ice Cream (Highlands)',
    category: 'Ice Cream',
    hint: 'Northeast neighbourhood scoop shop along 112 Avenue in Highlands',
    lat: 53.5647,
    lng: -113.4380,
  },
  {
    id: 'ic-made-by-marcus',
    name: 'Made by Marcus (Whyte Ave)',
    category: 'Ice Cream',
    hint: 'Craft ice cream shop famous for creative flavours on Whyte Avenue',
    lat: 53.5182,
    lng: -113.4987,
  },
  {
    id: 'ic-yelod',
    name: "Yelo'd Ice Cream + Bake Shoppe",
    category: 'Ice Cream',
    hint: 'Filipino-inspired soft serve (ube & pandan!) on Whyte Avenue',
    lat: 53.5182,
    lng: -113.4960,
  },
  {
    id: 'ic-white-rabbit',
    name: 'White Rabbit Ice Cream (110 St)',
    category: 'Ice Cream',
    hint: 'Small-batch Asian-inspired ice cream shop near MacEwan on 110 St',
    lat: 53.5490,
    lng: -113.5108,
  },
  {
    id: 'ic-annie-rue',
    name: 'Annie Rue Ice Cream',
    category: 'Ice Cream',
    hint: 'Southside small-batch ice cream shop along 111 Street near 65 Ave',
    lat: 53.5030,
    lng: -113.5163,
  },
  {
    id: 'ic-little-bear',
    name: 'Little Bear Gelato (Bountiful Market)',
    category: 'Ice Cream',
    hint: 'Artisan gelato stand inside Bountiful Farmers’ Market on 97 Street',
    lat: 53.4719,
    lng: -113.4804,
  },

  // ---- Pizza ----
  {
    id: 'pizza-sepps',
    name: "Sepp's Pizza",
    category: 'Pizza',
    hint: 'NY-style sourdough pies right by the U of A in Garneau',
    lat: 53.5216,
    lng: -113.5176,
  },
  {
    id: 'pizza-tonys',
    name: "Tony's Pizza Palace",
    category: 'Pizza',
    hint: 'Iconic old-school New York-style pizzeria on 111 Avenue',
    lat: 53.5589,
    lng: -113.4897,
  },
  {
    id: 'pizza-rosso',
    name: 'Rosso Pizzeria',
    category: 'Pizza',
    hint: 'Wood-fired Neapolitan pizza spot on 109 Street in Garneau',
    lat: 53.5234,
    lng: -113.5125,
  },
  {
    id: 'pizza-ragazzi',
    name: 'Ragazzi Bistro Italiano',
    category: 'Pizza',
    hint: 'Cozy Bonnie Doon Italian bistro famous for thin-crust pizza on 82 Ave',
    lat: 53.5184,
    lng: -113.4535,
  },
  {
    id: 'pizza-lovepizza',
    name: 'LovePizza (Downtown)',
    category: 'Pizza',
    hint: 'Local fast-fired artisan pizza shop on 109 Street near Jasper Ave',
    lat: 53.5427,
    lng: -113.5087,
  },

  // ---- Dim Sum ----
  {
    id: 'ds-golden-rice-bowl',
    name: 'Golden Rice Bowl',
    category: 'Dim Sum',
    hint: 'Classic southside dim sum hall with push carts on Gateway Blvd',
    lat: 53.4915,
    lng: -113.4907,
  },
  {
    id: 'ds-dynasty',
    name: 'Dynasty Century Palace',
    category: 'Dim Sum',
    hint: 'Bustling Chinatown weekend dim sum institution on 105 Avenue',
    lat: 53.5483,
    lng: -113.4882,
  },
  {
    id: 'ds-emperors-palace',
    name: "Emperor's Palace",
    category: 'Dim Sum',
    hint: 'Popular downtown Chinese banquet & dim sum hall on 100 Street',
    lat: 53.5504,
    lng: -113.4918,
  },
  {
    id: 'ds-jumbo',
    name: 'Jumbo Dim Sum Dining',
    category: 'Dim Sum',
    hint: 'West-end dim sum favourite right along 170 Street',
    lat: 53.5399,
    lng: -113.6143,
  },
  {
    id: 'ds-beijing-beijing',
    name: 'Beijing Beijing',
    category: 'Dim Sum',
    hint: 'Southside dim sum & seafood spot in South Park Village on Calgary Trail',
    lat: 53.4728,
    lng: -113.4940,
  },

  // ---- Sandwiches ----
  {
    id: 'sw-farrow-garneau',
    name: 'Farrow Sandwiches (Garneau)',
    category: 'Sandwiches',
    hint: 'Beloved Edmonton sandwich & cronut shop on 109 Street',
    lat: 53.5206,
    lng: -113.5124,
  },
  {
    id: 'sw-nhon-hoa',
    name: 'Nhon Hoa Sandwich Bar',
    category: 'Sandwiches',
    hint: 'Iconic Chinatown Vietnamese banh mi counter on 106 Avenue',
    lat: 53.5503,
    lng: -113.4897,
  },
  {
    id: 'sw-italian-centre',
    name: 'Italian Centre Shop (Little Italy)',
    category: 'Sandwiches',
    hint: 'Historic Little Italy grocer famous for deli sandwiches on 95 Street',
    lat: 53.5562,
    lng: -113.4852,
  },
  {
    id: 'sw-swiss-donair',
    name: 'Swiss Donair',
    category: 'Sandwiches',
    hint: 'Legendary northside donair shop on 144 Avenue near 82 Street',
    lat: 53.6073,
    lng: -113.4687,
  },
  {
    id: 'sw-damores',
    name: "D'Amore's Mercato",
    category: 'Sandwiches',
    hint: 'Northside Italian deli famous for stacked cold-cut subs on 127 Street',
    lat: 53.5890,
    lng: -113.5408,
  },

  // ---- Burgers ----
  {
    id: 'bg-jacks-downtown',
    name: "Jack's Burger Shack (Jasper Ave)",
    category: 'Burgers',
    hint: 'Cult-favourite smash burgers & milkshakes on downtown Jasper Ave',
    lat: 53.5411,
    lng: -113.4988,
  },
  {
    id: 'bg-woodshed',
    name: 'Woodshed Burgers (124 St)',
    category: 'Burgers',
    hint: 'Chef-driven craft burgers & patio along 124 Street in Westmount',
    lat: 53.5518,
    lng: -113.5357,
  },
  {
    id: 'bg-fox-burger',
    name: 'Fox Burger (Highlands)',
    category: 'Burgers',
    hint: 'Smash burgers & cocktails tucked into historic Highlands on 112 Ave',
    lat: 53.5648,
    lng: -113.4375,
  },
  {
    id: 'bg-flat-boy',
    name: 'Flat Boy Burgers',
    category: 'Burgers',
    hint: 'Crispy-edged smash burgers in Ritchie / Old Strathcona on 78 Ave',
    lat: 53.5144,
    lng: -113.4866,
  },
  {
    id: 'bg-yeg-burger',
    name: 'YEG Burger',
    category: 'Burgers',
    hint: 'Northside local burger joint along 121 Street & 151 Avenue',
    lat: 53.6185,
    lng: -113.5283,
  },

  // ---- Coffee Shops ----
  {
    id: 'cf-ace-garneau',
    name: 'Ace Coffee Roasters (Garneau)',
    category: 'Coffee Shops',
    hint: 'Local Edmonton roaster & espresso bar on 86 Avenue near U of A',
    lat: 53.5217,
    lng: -113.5176,
  },
  {
    id: 'cf-rogue-wave',
    name: 'Rogue Wave Coffee',
    category: 'Coffee Shops',
    hint: 'Specialty micro-roaster & pour-over bar on 119 Street in Prince Rupert',
    lat: 53.5632,
    lng: -113.5275,
  },
  {
    id: 'cf-coffee-bureau',
    name: 'Coffee Bureau (102 Ave)',
    category: 'Coffee Shops',
    hint: 'Minimalist specialty espresso bar in the Oliver / 124 Street area',
    lat: 53.5432,
    lng: -113.5347,
  },
  {
    id: 'cf-little-brick',
    name: 'Little Brick Cafe',
    category: 'Coffee Shops',
    hint: 'Historic 1903 brick house cafe tucked in the Riverdale valley',
    lat: 53.5421,
    lng: -113.4696,
  },
  {
    id: 'cf-square-1',
    name: 'Square 1 Coffee (Aspen Gardens)',
    category: 'Coffee Shops',
    hint: 'Cozy southwest neighbourhood cafe & bakery on Fairway Drive',
    lat: 53.4723,
    lng: -113.5398,
  },

  // ---- Climbing Gyms ----
  {
    id: 'cl-blocs',
    name: 'Blocs Climbing',
    category: 'Climbing Gyms',
    hint: 'Southside bouldering gym on 51 Avenue near Argyll',
    lat: 53.4876,
    lng: -113.4597,
  },
  {
    id: 'cl-boulders',
    name: 'Boulders Climbing',
    category: 'Climbing Gyms',
    hint: 'Downtown bouldering gym right near MacEwan on 107 Street',
    lat: 53.5480,
    lng: -113.5043,
  },
  {
    id: 'cl-factory',
    name: 'Factory Climbing (Rock Jungle)',
    category: 'Climbing Gyms',
    hint: 'West-end bouldering & rope climbing gym on 184 Street',
    lat: 53.5451,
    lng: -113.6391,
  },
  {
    id: 'cl-vertically-inclined',
    name: 'Vertically Inclined Rock Gym',
    category: 'Climbing Gyms',
    hint: 'Long-running Edmonton top-rope & lead climbing gym on Argyll Road',
    lat: 53.5013,
    lng: -113.4557,
  },
  {
    id: 'cl-wilson',
    name: 'Wilson Climbing Centre (U of A)',
    category: 'Climbing Gyms',
    hint: 'Massive university climbing wall inside the Van Vliet Complex',
    lat: 53.5232,
    lng: -113.5261,
  },

  // ---- Friends' Houses ----
  {
    id: 'fh-braxton',
    name: "Braxton's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Braxton lives?',
    lat: 53.5428,
    lng: -113.5326,
  },
  {
    id: 'fh-renne',
    name: "Renne's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Renne lives?',
    lat: 53.5440,
    lng: -113.5133,
  },
  {
    id: 'fh-johnny',
    name: "Johnny's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Johnny lives?',
    lat: 53.5322,
    lng: -113.4608,
  },
  {
    id: 'fh-thach',
    name: "Thach's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Thach lives?',
    lat: 53.5758,
    lng: -113.3948,
  },
  {
    id: 'fh-jason',
    name: "Jason's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Jason lives?',
    lat: 53.6115,
    lng: -113.5565,
  },
  {
    id: 'fh-james',
    name: "James' House",
    category: "Friends' Houses",
    hint: 'Do you actually know where James lives?',
    lat: 53.5632,
    lng: -113.4812,
  },
  {
    id: 'fh-anson',
    name: "Anson's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Anson lives?',
    lat: 53.4125,
    lng: -113.6435,
  },
  {
    id: 'fh-darren',
    name: "Darren's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Darren lives?',
    lat: 53.6086,
    lng: -113.5162,
  },
  {
    id: 'fh-colin',
    name: "Colin's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Colin lives?',
    lat: 53.4834,
    lng: -113.4165,
  },
  {
    id: 'fh-justin',
    name: "Justin's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Justin lives?',
    lat: 53.6215,
    lng: -113.4570,
  },
  {
    id: 'fh-dan',
    name: "Dan's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Dan lives?',
    lat: 53.5641,
    lng: -113.4061,
  },
  {
    id: 'fh-kevin',
    name: "Kevin's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Kevin lives?',
    lat: 53.5235,
    lng: -113.6393,
  },
  {
    id: 'fh-javin',
    name: "Javin's House",
    category: "Friends' Houses",
    hint: 'Do you actually know where Javin lives?',
    lat: 53.6312,
    lng: -113.5230,
  },
];

/**
 * 30 iconic World & Canadian landmarks for the Global Map Tap pack
 * (perfect when playing with out-of-town guests!).
 */
export const GLOBAL_LANDMARKS: readonly EdmontonLandmark[] = [
  { id: 'gl-cn-tower', name: 'CN Tower', category: 'Canada Icons', hint: 'Toronto’s iconic skyline needle', lat: 43.6426, lng: -79.3871 },
  { id: 'gl-banff', name: 'Banff Springs / Lake Louise', category: 'Canada Icons', hint: 'Turquoise glacier lake in the Canadian Rockies', lat: 51.4254, lng: -116.1773 },
  { id: 'gl-niagara', name: 'Niagara Falls', category: 'Canada Icons', hint: 'Massive waterfalls on the Ontario–NY border', lat: 43.0896, lng: -79.0849 },
  { id: 'gl-stanley-park', name: 'Stanley Park (Vancouver)', category: 'Canada Icons', hint: 'Coastal rainforest peninsula & seawall', lat: 49.3043, lng: -123.1443 },
  { id: 'gl-parliament-hill', name: 'Parliament Hill (Ottawa)', category: 'Canada Icons', hint: 'Gothic Revival seat of Canada’s government', lat: 45.4236, lng: -75.7009 },
  { id: 'gl-chateau-frontenac', name: 'Château Frontenac (Québec City)', category: 'Canada Icons', hint: 'Grand castle hotel overlooking the St. Lawrence', lat: 46.8122, lng: -71.2052 },
  { id: 'gl-eiffel', name: 'Eiffel Tower', category: 'World Wonders', hint: 'Iron lattice landmark in Paris', lat: 48.8584, lng: 2.2945 },
  { id: 'gl-colosseum', name: 'The Colosseum', category: 'World Wonders', hint: 'Ancient Roman gladiator amphitheatre', lat: 41.8902, lng: 12.4922 },
  { id: 'gl-statue-liberty', name: 'Statue of Liberty', category: 'North America', hint: 'Copper beacon in New York Harbor', lat: 40.6892, lng: -74.0445 },
  { id: 'gl-golden-gate', name: 'Golden Gate Bridge', category: 'North America', hint: 'International-orange suspension bridge in San Francisco', lat: 37.8199, lng: -122.4783 },
  { id: 'gl-grand-canyon', name: 'Grand Canyon (South Rim)', category: 'North America', hint: 'Mile-deep Arizona gorge carved by the Colorado River', lat: 36.0544, lng: -112.1401 },
  { id: 'gl-chichen-itza', name: 'Chichén Itzá', category: 'World Wonders', hint: 'Mayan stepped pyramid in Yucatán, Mexico', lat: 20.6843, lng: -88.5678 },
  { id: 'gl-machu-picchu', name: 'Machu Picchu', category: 'World Wonders', hint: 'Incan mountaintop citadel in the Peruvian Andes', lat: -13.1631, lng: -72.5450 },
  { id: 'gl-christ-redeemer', name: 'Christ the Redeemer', category: 'World Wonders', hint: 'Art Deco statue towering over Rio de Janeiro', lat: -22.9519, lng: -43.2105 },
  { id: 'gl-big-ben', name: 'Big Ben & Westminster', category: 'Europe', hint: 'Clock tower on the River Thames in London', lat: 51.5007, lng: -0.1246 },
  { id: 'gl-sagrada-familia', name: 'Sagrada Família', category: 'Europe', hint: 'Gaudí’s soaring unfinished basilica in Barcelona', lat: 41.4036, lng: 2.1744 },
  { id: 'gl-acropolis', name: 'The Acropolis (Parthenon)', category: 'Europe', hint: 'Ancient marble temple high above Athens', lat: 37.9715, lng: 23.7257 },
  { id: 'gl-stonehenge', name: 'Stonehenge', category: 'Europe', hint: 'Prehistoric stone ring on Salisbury Plain', lat: 51.1789, lng: -1.8262 },
  { id: 'gl-pyramids-giza', name: 'Great Pyramid of Giza', category: 'Africa & Middle East', hint: 'Last standing Ancient Wonder outside Cairo', lat: 29.9792, lng: 31.1342 },
  { id: 'gl-petra', name: 'Petra (The Treasury)', category: 'Africa & Middle East', hint: 'Rose-red rock-carved city in Jordan', lat: 30.3285, lng: 35.4444 },
  { id: 'gl-burj-khalifa', name: 'Burj Khalifa', category: 'Africa & Middle East', hint: 'World’s tallest skyscraper in Dubai', lat: 25.1972, lng: 55.2744 },
  { id: 'gl-table-mountain', name: 'Table Mountain', category: 'Africa & Middle East', hint: 'Flat-topped peak overlooking Cape Town', lat: -33.9628, lng: 18.4098 },
  { id: 'gl-taj-mahal', name: 'Taj Mahal', category: 'Asia', hint: 'Ivory-white marble mausoleum in Agra, India', lat: 27.1751, lng: 78.0421 },
  { id: 'gl-great-wall', name: 'Great Wall (Mutianyu)', category: 'Asia', hint: 'Ancient stone fortification north of Beijing', lat: 40.4319, lng: 116.5704 },
  { id: 'gl-mount-fuji', name: 'Mount Fuji', category: 'Asia', hint: 'Snow-capped volcanic cone southwest of Tokyo', lat: 35.3606, lng: 138.7274 },
  { id: 'gl-tokyo-tower', name: 'Tokyo Tower / Shibuya', category: 'Asia', hint: 'Red-and-white tower in the heart of Tokyo', lat: 35.6586, lng: 139.7454 },
  { id: 'gl-n-seoul-tower', name: 'N Seoul Tower', category: 'Asia', hint: 'Observation tower atop Namsan Mountain in Seoul', lat: 37.5512, lng: 126.9882 },
  { id: 'gl-marina-bay-sands', name: 'Marina Bay Sands', category: 'Asia', hint: 'Three-tower rooftop infinity pool in Singapore', lat: 1.2834, lng: 103.8607 },
  { id: 'gl-angkor-wat', name: 'Angkor Wat', category: 'Asia', hint: 'Vast ancient temple complex in Cambodia', lat: 13.4125, lng: 103.8670 },
  { id: 'gl-sydney-opera', name: 'Sydney Opera House', category: 'Oceania', hint: 'White sail-shaped performing arts center in Australia', lat: -33.8568, lng: 151.2153 },
];

/**
 * Great-circle distance in kilometers between two GPS coordinates.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 1000) / 1000;
}

/**
 * City-scale Map Tap scoring curve for Edmonton (0..1000 points).
 * Within 150m = full 1000 pts; smooth exponential decay across Edmonton (~22 km span).
 */
export function scoreEdmontonDistance(distanceKm: number, isGlobal = false): number {
  if (isGlobal) {
    if (distanceKm <= 25) return 1000;
    const raw = 1000 * Math.exp(-(distanceKm - 25) / 1800);
    return Math.max(0, Math.min(1000, Math.round(raw)));
  }
  if (distanceKm <= 0.15) return 1000;
  const effective = distanceKm - 0.15;
  const raw = 1000 * Math.exp(-effective / 3.8);
  return Math.max(0, Math.min(1000, Math.round(raw)));
}

const FOOD_CATEGORIES = new Set([
  'Food & Drink',
  'Restaurants & Bars',
  'Chinatown',
  'Hot Pot',
  'Ramen',
  'Ice Cream',
  'Pizza',
  'Dim Sum',
  'Sandwiches',
  'Burgers',
  'Coffee Shops',
]);

/**
 * Picks `count` landmarks (default 5) prioritizing 1 per distinct category so
 * each match tours a wide variety of Edmonton locations, or filtered by `pack`.
 */
export function pickEdmontonLandmarks(
  count: number,
  rng: () => number = Math.random,
  pack: 'all' | 'friends' | 'food' | 'landmarks' | 'global' = 'all'
): EdmontonLandmark[] {
  if (pack === 'global') {
    const byCat = new Map<string, EdmontonLandmark[]>();
    for (const lm of GLOBAL_LANDMARKS) {
      const arr = byCat.get(lm.category) ?? [];
      arr.push(lm);
      byCat.set(lm.category, arr);
    }
    const cats = [...byCat.keys()];
    for (let i = cats.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cats[i], cats[j]] = [cats[j], cats[i]];
    }
    const picked: EdmontonLandmark[] = [];
    const used = new Set<string>();
    for (let i = 0; i < count; i++) {
      const pool = (byCat.get(cats[i % cats.length]) ?? []).filter((l) => !used.has(l.id));
      if (pool.length === 0) continue;
      const chosen = pool[Math.floor(rng() * pool.length)];
      picked.push(chosen);
      used.add(chosen.id);
    }
    return picked;
  }

  const filtered = EDMONTON_LANDMARKS.filter((lm) => {
    if (pack === 'friends') return lm.category === "Friends' Houses";
    if (pack === 'food') return FOOD_CATEGORIES.has(lm.category);
    if (pack === 'landmarks') {
      return lm.category !== "Friends' Houses" && !FOOD_CATEGORIES.has(lm.category);
    }
    return true;
  });

  const source = filtered.length > 0 ? filtered : EDMONTON_LANDMARKS;
  const byCategory = new Map<string, EdmontonLandmark[]>();
  for (const lm of source) {
    const arr = byCategory.get(lm.category) ?? [];
    arr.push(lm);
    byCategory.set(lm.category, arr);
  }

  const shuffle = <T,>(list: T[]): T[] => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const categories = shuffle(Array.from(byCategory.keys()));
  const picked: EdmontonLandmark[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < count; i++) {
    const cat = categories[i % categories.length];
    const pool = (byCategory.get(cat) ?? []).filter((l) => !usedIds.has(l.id));
    if (pool.length === 0) continue;
    const chosen = pool[Math.floor(rng() * pool.length)];
    picked.push(chosen);
    usedIds.add(chosen.id);
  }

  return picked;
}
