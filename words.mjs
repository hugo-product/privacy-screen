// Words the privacy screen replaces with vegetables. Edits apply at the next page load.
// A trailing * matches any ending (porn* -> porno, pornography).
// Matching ignores case and only takes whole words, so "ass" never touches "assets".
// Project-specific words (a brand name, your app's own wording) go in words.local.mjs, which git
// ignores: export const WORDS = ["..."]. It is merged into this list.
let LOCAL_WORDS = [];
try {
  LOCAL_WORDS = (await import(`./words.local.mjs?v=${Date.now()}`)).WORDS ?? [];
} catch {}

const BASE_WORDS = [
  // English
  "sex*", "porn*", "nsfw", "xxx", "nude", "nudes", "nudity", "naked", "topless", "undress*",
  "boob*", "breast*", "tits", "titty", "titties", "nipple*", "pussy", "pussies", "vagina*",
  "cock", "cocks", "dick", "dicks", "penis*", "ass", "asses", "asshole*", "butt", "butts", "booty",
  "anal", "cum", "cumshot*", "creampie*", "orgasm*", "fuck*", "blowjob*", "handjob*", "deepthroat*",
  "horny", "kinky", "fetish*", "bdsm", "bondage", "spank*", "submissive", "dominatrix",
  "erotic*", "sensual*", "seduc*", "lust", "lustful", "moan*", "lingerie", "thong*",
  "stripper*", "striptease", "milf*", "hentai", "slut*", "whore*", "bitch*", "dildo*", "vibrator*",
  "masturb*",
  // Sexual positions and acts (phrases count as one word)
  "doggy*", "doggy style", "cowgirl*", "reverse cowgirl", "revcow*", "missionary", "sixty-nine",
  "spooning", "scissoring", "piledriver", "full nelson", "prone bone", "legs up", "facesitting",
  "face sitting", "titjob*", "titfuck*", "footjob*", "rimming", "rimjob*", "fingering", "squirt*",
  "gangbang*", "blowbang*", "bukkake", "threesome*", "foursome*", "orgy", "orgies", "pov",
  // Français
  "nue", "nues", "seins", "sein", "téton*", "chatte*", "cul", "baise*", "salope*", "pute*",
  "branle*", "jouir", "jouis", "orgasme*", "érot*", "fesse*", "fellation*", "sodomie*",
  "cochonne*", "coquine*", "strip-tease", "levrette", "missionnaire", "andromaque",
  "soixante-neuf", "partouze*",
  // Suggestive words that give away an adult app, even without explicit content
  "spicy", "hot", "hottie*", "sultry", "steamy", "naughty", "flirt*", "lewd", "uncensored",
  "unfiltered", "explicit", "adult", "intimate", "intimacy", "girlfriend*", "boyfriend*", "girl",
  "girls", "babe", "babes", "waifu*", "bikini*", "busty", "curvy", "thicc", "petite", "teen", "teens",
  "camgirl*", "onlyfans", "escort*", "mistress*", "domme", "dungeon*", "slave*", "unblur*",
];

export const WORDS = [...BASE_WORDS, ...LOCAL_WORDS];

// Common vegetables with no double meaning (no eggplant, cucumber, carrot, zucchini or asparagus).
// Each word gets the one closest to its own length, so lengths from 3 to 16 letters are all covered.
export const VEGETABLES = [
  "pea", "yam", "kale", "leek", "okra", "beet", "chard", "onion", "radish", "turnip", "celery",
  "endive", "fennel", "squash", "parsnip", "lettuce", "spinach", "shallot", "cabbage", "broccoli",
  "rutabaga", "kohlrabi", "beetroot", "artichoke", "green bean", "watercress", "cauliflower",
  "bell pepper", "swiss chard", "sweet potato", "napa cabbage", "savoy cabbage", "collard greens",
  "brussels sprout", "butternut squash",
];
