// Words the privacy screen replaces with vegetables. Edits apply at the next page load.
// A trailing * matches any ending (porn* -> porno, pornography).
// Matching ignores case and only takes whole words, so "ass" never touches "assets".
export const WORDS = [
  // English
  "sex*", "porn*", "nsfw", "xxx", "nude", "nudes", "nudity", "naked", "topless", "undress*",
  "boob*", "breast*", "tits", "titty", "titties", "nipple*", "pussy", "pussies", "vagina*",
  "cock", "cocks", "dick", "dicks", "penis*", "ass", "asses", "asshole*", "butt", "butts", "booty",
  "anal", "cum", "cumshot*", "creampie*", "orgasm*", "fuck*", "blowjob*", "handjob*", "deepthroat*",
  "horny", "kinky", "fetish*", "bdsm", "bondage", "spank*", "submissive", "dominatrix",
  "erotic*", "sensual*", "seduc*", "lust", "lustful", "moan*", "lingerie", "thong*",
  "stripper*", "striptease", "milf*", "hentai", "slut*", "whore*", "bitch*", "dildo*", "vibrator*",
  "masturb*",
  // Français
  "nue", "nues", "seins", "sein", "téton*", "chatte*", "cul", "baise*", "salope*", "pute*",
  "branle*", "jouir", "jouis", "orgasme*", "érot*", "fesse*", "fellation*", "sodomie*",
  "cochonne*", "coquine*", "strip-tease",
];

// Common vegetables a French speaker knows, with no double meaning. Each word gets the one
// closest to its own length, so lengths from 3 to 17 letters are all covered.
export const VEGETABLES = [
  "ail", "pois", "chou", "navet", "radis", "mâche", "endive", "céleri", "panais", "blette", "oignon",
  "laitue", "brocoli", "épinard", "potiron", "poivron", "cresson", "fenouil", "échalote", "rutabaga",
  "salsifis", "artichaut", "betterave", "chou-rave", "pissenlit", "chou-fleur", "petit pois",
  "topinambour", "haricot vert", "patate douce", "pomme de terre", "chou romanesco", "chou de Bruxelles",
];
