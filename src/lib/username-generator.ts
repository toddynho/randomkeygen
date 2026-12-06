import { getSecureRandomInt } from './crypto.ts'

export type UsernameStyle = 'gaming' | 'professional' | 'memorable' | 'brandable' | 'burner'
export type UsernameCase = 'pascal' | 'camel' | 'lower' | 'upper'
export type UsernameSeparator = '' | '_' | '-' | '.'
export type NumberMode = 'none' | '2' | '3' | '4'
export type KeywordPosition = 'auto' | 'start' | 'end'
export type PlatformId =
  | 'any'
  | 'github'
  | 'discord'
  | 'x'
  | 'instagram'
  | 'tiktok'
  | 'reddit'
  | 'twitch'
  | 'xbox'
  | 'psn'
  | 'minecraft'
  | 'roblox'
  | 'email'

export interface PlatformRule {
  id: PlatformId
  name: string
  shortName: string
  preset: boolean
  minLength: number
  maxLength: number
  allowedSeparators: UsernameSeparator[]
  defaultSeparator: UsernameSeparator
  defaultCase: UsernameCase
  defaultStyle: UsernameStyle
  defaultNumbers: NumberMode
  allowsUppercase: boolean
  rulesSummary: string
  quirk: string
  checkUrl?: (username: string) => string
  validate: (username: string) => boolean
}

export interface UsernameOptions {
  style: UsernameStyle
  platform: PlatformId
  separator: UsernameSeparator
  caseStyle: UsernameCase
  numberMode: NumberMode
  maxLength: number
  alliterate: boolean
  keyword: string
  keywordPosition: KeywordPosition
}

export const DEFAULT_USERNAME_OPTIONS: UsernameOptions = {
  style: 'gaming',
  platform: 'any',
  separator: '',
  caseStyle: 'pascal',
  numberMode: '2',
  maxLength: 20,
  alliterate: false,
  keyword: '',
  keywordPosition: 'auto',
}

export const PLATFORMS: PlatformRule[] = [
  {
    id: 'any',
    name: 'Any Platform',
    shortName: 'Any',
    preset: true,
    minLength: 3,
    maxLength: 24,
    allowedSeparators: ['', '_', '-', '.'],
    defaultSeparator: '',
    defaultCase: 'pascal',
    defaultStyle: 'gaming',
    defaultNumbers: '2',
    allowsUppercase: true,
    rulesSummary: '3–24 chars · letters, digits, _ - .',
    quirk: 'Flexible default for general accounts',
    validate: (u) => /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,22}[a-zA-Z0-9]$/.test(u) && !u.includes('..'),
  },
  {
    id: 'github',
    name: 'GitHub',
    shortName: 'GitHub',
    preset: true,
    minLength: 1,
    maxLength: 39,
    allowedSeparators: ['', '-'],
    defaultSeparator: '-',
    defaultCase: 'lower',
    defaultStyle: 'professional',
    defaultNumbers: 'none',
    allowsUppercase: true,
    rulesSummary: '1–39 chars · A–Z, 0–9, single hyphens',
    quirk: 'No underscores or leading/trailing/double hyphens',
    checkUrl: (u) => `https://github.com/${encodeURIComponent(u)}`,
    validate: (u) => /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(u),
  },
  {
    id: 'discord',
    name: 'Discord',
    shortName: 'Discord',
    preset: true,
    minLength: 2,
    maxLength: 32,
    allowedSeparators: ['', '_', '.'],
    defaultSeparator: '.',
    defaultCase: 'lower',
    defaultStyle: 'memorable',
    defaultNumbers: 'none',
    allowsUppercase: false,
    rulesSummary: '2–32 chars · lowercase a–z, 0–9, _ .',
    quirk: 'Lowercase only; no consecutive periods (..)',
    validate: (u) => /^[a-z0-9_.]{2,32}$/.test(u) && !u.includes('..'),
  },
  {
    id: 'x',
    name: 'X / Twitter',
    shortName: 'X',
    preset: true,
    minLength: 4,
    maxLength: 15,
    allowedSeparators: ['', '_'],
    defaultSeparator: '_',
    defaultCase: 'lower',
    defaultStyle: 'brandable',
    defaultNumbers: 'none',
    allowsUppercase: true,
    rulesSummary: '4–15 chars · A–Z, 0–9, underscore',
    quirk: 'Strict 15-char cap; no hyphens or periods',
    checkUrl: (u) => `https://x.com/${encodeURIComponent(u)}`,
    validate: (u) => /^[a-zA-Z0-9_]{4,15}$/.test(u),
  },
  {
    id: 'instagram',
    name: 'Instagram',
    shortName: 'Instagram',
    preset: true,
    minLength: 1,
    maxLength: 30,
    allowedSeparators: ['', '_', '.'],
    defaultSeparator: '.',
    defaultCase: 'lower',
    defaultStyle: 'memorable',
    defaultNumbers: 'none',
    allowsUppercase: false,
    rulesSummary: '1–30 chars · lowercase a–z, 0–9, _ .',
    quirk: 'Cannot end in a period or contain double periods',
    checkUrl: (u) => `https://www.instagram.com/${encodeURIComponent(u)}/`,
    validate: (u) => /^[a-z0-9_.]{1,30}$/.test(u) && !u.includes('..') && !u.endsWith('.'),
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TikTok',
    preset: false,
    minLength: 2,
    maxLength: 24,
    allowedSeparators: ['', '_', '.'],
    defaultSeparator: '.',
    defaultCase: 'lower',
    defaultStyle: 'brandable',
    defaultNumbers: 'none',
    allowsUppercase: false,
    rulesSummary: '2–24 chars · lowercase a–z, 0–9, _ .',
    quirk: 'Cannot end with a period; digits-only disallowed',
    checkUrl: (u) => `https://www.tiktok.com/@${encodeURIComponent(u)}`,
    validate: (u) => /^[a-z0-9_.]{2,24}$/.test(u) && !u.endsWith('.') && !/^[0-9]+$/.test(u),
  },
  {
    id: 'reddit',
    name: 'Reddit',
    shortName: 'Reddit',
    preset: true,
    minLength: 3,
    maxLength: 20,
    allowedSeparators: ['', '_', '-'],
    defaultSeparator: '_',
    defaultCase: 'pascal',
    defaultStyle: 'memorable',
    defaultNumbers: '2',
    allowsUppercase: true,
    rulesSummary: '3–20 chars · A–Z, 0–9, _ and -',
    quirk: 'Permanent after creation; no periods allowed',
    checkUrl: (u) => `https://www.reddit.com/user/${encodeURIComponent(u)}`,
    validate: (u) => /^[a-zA-Z0-9_-]{3,20}$/.test(u),
  },
  {
    id: 'twitch',
    name: 'Twitch',
    shortName: 'Twitch',
    preset: true,
    minLength: 4,
    maxLength: 25,
    allowedSeparators: ['', '_'],
    defaultSeparator: '',
    defaultCase: 'pascal',
    defaultStyle: 'gaming',
    defaultNumbers: 'none',
    allowsUppercase: true,
    rulesSummary: '4–25 chars · A–Z, 0–9, underscore',
    quirk: 'Cannot start with an underscore; no hyphens',
    checkUrl: (u) => `https://www.twitch.tv/${encodeURIComponent(u)}`,
    validate: (u) => /^[a-zA-Z0-9][a-zA-Z0-9_]{3,24}$/.test(u),
  },
  {
    id: 'xbox',
    name: 'Xbox Gamertag',
    shortName: 'Xbox · ≤12',
    preset: true,
    minLength: 3,
    maxLength: 12,
    allowedSeparators: [''],
    defaultSeparator: '',
    defaultCase: 'pascal',
    defaultStyle: 'gaming',
    defaultNumbers: 'none',
    allowsUppercase: true,
    rulesSummary: '3–12 chars · letters & digits only',
    quirk: 'Must start with a letter; 12-char limit on modern tags',
    validate: (u) => /^[a-zA-Z][a-zA-Z0-9]{2,11}$/.test(u),
  },
  {
    id: 'psn',
    name: 'PlayStation (PSN)',
    shortName: 'PSN',
    preset: false,
    minLength: 3,
    maxLength: 16,
    allowedSeparators: ['', '_', '-'],
    defaultSeparator: '_',
    defaultCase: 'pascal',
    defaultStyle: 'gaming',
    defaultNumbers: '2',
    allowsUppercase: true,
    rulesSummary: '3–16 chars · starts with letter, _ and -',
    quirk: 'Must begin with a letter (A–Z); max 16 chars',
    validate: (u) => /^[a-zA-Z][a-zA-Z0-9_-]{2,15}$/.test(u),
  },
  {
    id: 'minecraft',
    name: 'Minecraft',
    shortName: 'Minecraft',
    preset: false,
    minLength: 3,
    maxLength: 16,
    allowedSeparators: ['', '_'],
    defaultSeparator: '_',
    defaultCase: 'pascal',
    defaultStyle: 'gaming',
    defaultNumbers: 'none',
    allowsUppercase: true,
    rulesSummary: '3–16 chars · A–Z, 0–9, underscore',
    quirk: 'No hyphens or dots; strict 16-char Java limit',
    validate: (u) => /^[a-zA-Z0-9_]{3,16}$/.test(u),
  },
  {
    id: 'roblox',
    name: 'Roblox',
    shortName: 'Roblox',
    preset: false,
    minLength: 3,
    maxLength: 20,
    allowedSeparators: ['', '_'],
    defaultSeparator: '_',
    defaultCase: 'pascal',
    defaultStyle: 'gaming',
    defaultNumbers: '2',
    allowsUppercase: true,
    rulesSummary: '3–20 chars · A–Z, 0–9, max 1 underscore',
    quirk: 'At most one underscore; cannot start or end with _',
    validate: (u) =>
      /^[a-zA-Z0-9_]{3,20}$/.test(u) &&
      !u.startsWith('_') &&
      !u.endsWith('_') &&
      (u.match(/_/g)?.length ?? 0) <= 1,
  },
  {
    id: 'email',
    name: 'Email Alias / Burner',
    shortName: 'Email Alias',
    preset: true,
    minLength: 6,
    maxLength: 30,
    allowedSeparators: ['.', '-', '_'],
    defaultSeparator: '.',
    defaultCase: 'lower',
    defaultStyle: 'burner',
    defaultNumbers: '3',
    allowsUppercase: false,
    rulesSummary: '6–30 chars · lowercase a–z, 0–9, . - _',
    quirk: 'Ideal for SimpleLogin, Fastmail & Hide My Email aliases',
    validate: (u) => /^[a-z0-9][a-z0-9._-]{4,28}[a-z0-9]$/.test(u) && !u.includes('..'),
  },
]

export const PLATFORM_MAP: Record<PlatformId, PlatformRule> = Object.fromEntries(
  PLATFORMS.map((p) => [p.id, p]),
) as Record<PlatformId, PlatformRule>

export const CONCRETE_PLATFORMS = PLATFORMS.filter((p) => p.id !== 'any')
export const PRESET_PLATFORMS = PLATFORMS.filter((p) => p.preset)

// --- Curated vocabularies (broad A–Z coverage, zero cringe, crisp length) ---

export const GAMING_ADJECTIVES: readonly string[] = [
  'amber', 'apex', 'arcane', 'arctic', 'ashen', 'astral', 'atomic', 'azure',
  'blazing', 'bold', 'brazen', 'brisk', 'bronze', 'calm', 'carbon', 'celestial',
  'chrome', 'cinder', 'cobalt', 'copper', 'cosmic', 'crimson', 'cryptic', 'cyber',
  'dark', 'daring', 'digital', 'drifting', 'dusk', 'dynamic', 'electric', 'ember',
  'emerald', 'epic', 'ethereal', 'fabled', 'feral', 'fierce', 'flint', 'frost',
  'frozen', 'fusion', 'gilded', 'glacial', 'golden', 'granite', 'grim', 'halcyon',
  'hidden', 'hollow', 'hyper', 'icy', 'ignis', 'indigo', 'ionic', 'iron',
  'ivory', 'jade', 'jagged', 'jet', 'keen', 'kinetic', 'lazer', 'lethal',
  'lively', 'lucid', 'lunar', 'magma', 'magnetic', 'marble', 'mighty', 'misty',
  'molten', 'mystic', 'nebula', 'neon', 'nimble', 'nitro', 'noble', 'nordic',
  'nova', 'obsidian', 'omega', 'onyx', 'opal', 'orbital', 'pale', 'phantom',
  'photon', 'plasma', 'polar', 'primal', 'prism', 'pulse', 'pyro', 'quantum',
  'quartz', 'quick', 'radiant', 'rapid', 'razor', 'rogue', 'royal', 'ruby',
  'runic', 'sable', 'savage', 'scarlet', 'shadow', 'sharp', 'shifting', 'silent',
  'silver', 'sleek', 'solar', 'sonic', 'spectral', 'stark', 'static', 'steel',
  'stellar', 'storm', 'stray', 'swift', 'tactical', 'tempest', 'thermal', 'thunder',
  'tidal', 'titan', 'topaz', 'turbo', 'twilight', 'ultra', 'umber', 'valiant',
  'vanguard', 'vapor', 'velvet', 'venom', 'verdant', 'vermilion', 'vicious', 'violet',
  'vivid', 'void', 'volatile', 'volt', 'vortex', 'wandering', 'warden', 'wicked',
  'wild', 'winter', 'wired', 'wise', 'wraith', 'xenon', 'zealous', 'zero',
]

export const GAMING_NOUNS: readonly string[] = [
  'ace', 'aegis', 'albatross', 'anvil', 'archer', 'arrow', 'atlas', 'aurora',
  'bandit', 'banshee', 'basilisk', 'bastion', 'beacon', 'bear', 'blade', 'blaze',
  'bolt', 'brawler', 'breaker', 'byte', 'captain', 'catalyst', 'centaur', 'champion',
  'chimera', 'cipher', 'claw', 'cobra', 'colossus', 'comet', 'condor', 'corsair',
  'coyote', 'crusader', 'cyclone', 'dagger', 'drake', 'dragon', 'drifter', 'druid',
  'dynamo', 'eagle', 'echo', 'eclipse', 'enigma', 'falcon', 'fang', 'fenrir',
  'flame', 'flash', 'flux', 'forge', 'fox', 'fury', 'gale', 'gambit',
  'gargoyle', 'ghost', 'glacier', 'gladiator', 'golem', 'griffin', 'guardian', 'harbinger',
  'hawk', 'helion', 'herald', 'hero', 'hornet', 'hound', 'hunter', 'hydra',
  'impulse', 'jackal', 'jaguar', 'jester', 'juggernaut', 'kestrel', 'knight', 'kraken',
  'lancer', 'legend', 'leopard', 'leviathan', 'lion', 'lynx', 'mage', 'mammoth',
  'mantis', 'marauder', 'marshal', 'matrix', 'maverick', 'meteor', 'mirage', 'monarch',
  'monolith', 'mystic', 'nemesis', 'nexus', 'nighthawk', 'ninja', 'nomad', 'nova',
  'oracle', 'orbit', 'orca', 'osprey', 'outlaw', 'owl', 'paladin', 'panther',
  'paragon', 'phantom', 'phoenix', 'pilot', 'pixel', 'predator', 'prism', 'prowler',
  'pulsar', 'puma', 'pyre', 'quasar', 'quiver', 'raider', 'ranger', 'raptor',
  'raven', 'reaper', 'reaver', 'rebel', 'relic', 'rift', 'ronin', 'saber',
  'sage', 'samurai', 'scorpion', 'scout', 'seeker', 'sentinel', 'serpent', 'shaman',
  'shark', 'shield', 'shogun', 'sniper', 'spark', 'specter', 'sphinx', 'spider',
  'spire', 'spirit', 'stalker', 'striker', 'strider', 'surge', 'talon', 'tempest',
  'templar', 'tiger', 'titan', 'trident', 'trooper', 'valkyrie', 'vanguard', 'vector',
  'vertex', 'viking', 'viper', 'voyager', 'warden', 'warlock', 'warrior', 'watcher',
  'wisp', 'wizard', 'wolf', 'wolverine', 'wraith', 'wyvern', 'zenith', 'zephyr',
]

export const PRO_ROOTS: readonly string[] = [
  'alder', 'alpine', 'anchor', 'arbor', 'arch', 'aspen', 'atlas', 'axis',
  'banyan', 'basalt', 'beacon', 'birch', 'boulder', 'branch', 'bridge', 'brook',
  'cadence', 'cairn', 'caliber', 'canopy', 'canvas', 'canyon', 'cedar', 'chalk',
  'chrome', 'cipher', 'citadel', 'clarity', 'cliff', 'clover', 'cobalt', 'column',
  'compass', 'conduit', 'copper', 'coral', 'cortex', 'cove', 'crest', 'current',
  'cypress', 'datum', 'delta', 'draft', 'dune', 'echo', 'elm', 'ember',
  'epoch', 'equinox', 'estuary', 'facet', 'fern', 'field', 'finch', 'fjord',
  'flint', 'foliage', 'forest', 'foundry', 'frame', 'frontier', 'glade', 'granite',
  'grove', 'harbor', 'hazel', 'hearth', 'helix', 'hemlock', 'horizon', 'index',
  'inlet', 'juniper', 'keel', 'kernel', 'keystone', 'knoll', 'lagoon', 'lantern',
  'larch', 'lattice', 'laurel', 'ledger', 'linden', 'linen', 'locus', 'loam',
  'maple', 'marble', 'meadow', 'meridian', 'mesa', 'method', 'metric', 'mill',
  'mineral', 'mosaic', 'north', 'oak', 'ochre', 'olive', 'orbit', 'origin',
  'packet', 'parser', 'path', 'peak', 'pebble', 'pillar', 'pine', 'pivot',
  'plains', 'plumb', 'poplar', 'portal', 'prairie', 'prism', 'quarry', 'quartz',
  'radius', 'raster', 'redwood', 'reed', 'relay', 'ridge', 'river', 'rowan',
  'saffron', 'sage', 'sandstone', 'schema', 'sequoia', 'shader', 'shore', 'signal',
  'slate', 'socket', 'solstice', 'spruce', 'strata', 'stream', 'summit', 'syntax',
  'terrace', 'thicket', 'thread', 'timber', 'tundra', 'umber', 'upland', 'vale',
  'valley', 'vector', 'verge', 'vertex', 'vessel', 'vista', 'walnut', 'willow',
]

export const PRO_MODIFIERS: readonly string[] = [
  'ai', 'api', 'app', 'arc', 'base', 'bit', 'box', 'build',
  'byte', 'cast', 'cli', 'cloud', 'code', 'co', 'core', 'craft',
  'ctrl', 'data', 'desk', 'dev', 'docs', 'dot', 'edge', 'eng',
  'field', 'flow', 'forge', 'form', 'frame', 'fx', 'git', 'grid',
  'guild', 'hq', 'hub', 'io', 'kit', 'lab', 'labs', 'lane',
  'line', 'link', 'log', 'logic', 'loop', 'made', 'map', 'mesh',
  'mint', 'mode', 'net', 'node', 'ops', 'os', 'pad', 'path',
  'port', 'press', 'pro', 'pub', 'run', 'scale', 'sec', 'ship',
  'site', 'soft', 'spec', 'src', 'stack', 'std', 'studio', 'sync',
  'sys', 'tech', 'tool', 'type', 'ui', 'unit', 'ux', 'ware',
  'wave', 'web', 'wire', 'work', 'works', 'zone',
]

export const MEMORABLE_ADJECTIVES: readonly string[] = [
  'agile', 'amber', 'apple', 'autumn', 'breezy', 'bright', 'brisk', 'bubbly',
  'calm', 'candid', 'cheerful', 'chilly', 'citrus', 'clear', 'clever', 'cloudy',
  'coastal', 'cozy', 'crisp', 'curious', 'dappled', 'dazzling', 'dewy', 'drifting',
  'eager', 'early', 'earthy', 'easy', 'emerald', 'faint', 'festive', 'fizzy',
  'floral', 'fluffy', 'foggy', 'fond', 'forest', 'fresh', 'friendly', 'frosty',
  'gentle', 'gilded', 'glad', 'gleaming', 'glossy', 'golden', 'graceful', 'grainy',
  'grassy', 'happy', 'harbor', 'hazy', 'hearty', 'honey', 'humble', 'icy',
  'indigo', 'ivory', 'jaunty', 'jolly', 'joyful', 'keen', 'kind', 'leafy',
  'lemon', 'light', 'lilac', 'lively', 'lofty', 'lucky', 'lunar', 'lush',
  'maple', 'meadow', 'mellow', 'merry', 'mild', 'minty', 'misty', 'modern',
  'mossy', 'neat', 'nimble', 'noble', 'nordic', 'nutty', 'oatmeal', 'olive',
  'opal', 'orchard', 'pastel', 'peaceful', 'peachy', 'pebble', 'peppy', 'perky',
  'piney', 'placid', 'playful', 'plum', 'plush', 'polar', 'polite', 'quiet',
  'quirky', 'rainy', 'rapid', 'rosy', 'rustic', 'saffron', 'sandy', 'savory',
  'serene', 'shady', 'shiny', 'silky', 'silver', 'simple', 'sleepy', 'smooth',
  'snappy', 'snowy', 'snug', 'soft', 'solar', 'sparkly', 'spicy', 'sprightly',
  'spruce', 'starry', 'steady', 'still', 'stony', 'sunny', 'sweet', 'swift',
  'tangy', 'teal', 'tender', 'tidy', 'toasty', 'tranquil', 'trim', 'velvet',
  'verdant', 'vibrant', 'vivid', 'warm', 'whimsical', 'wild', 'windy', 'witty',
  'woodland', 'woolly', 'zesty', 'zippy',
]

export const MEMORABLE_NOUNS: readonly string[] = [
  'acorn', 'alpaca', 'anchor', 'apple', 'apricot', 'badger', 'bagel', 'bamboo',
  'banjo', 'banyan', 'barley', 'basket', 'beacon', 'beagle', 'beaver', 'berry',
  'birch', 'bison', 'blossom', 'bluebird', 'bluejay', 'bobcat', 'bonsai', 'breeze',
  'briar', 'brook', 'cabin', 'cactus', 'canary', 'canoe', 'canyon', 'capybara',
  'cardinal', 'caribou', 'cedar', 'chalk', 'cherry', 'chestnut', 'chipmunk', 'cider',
  'clover', 'cocoa', 'comet', 'compass', 'condor', 'coral', 'corgi', 'cottage',
  'crane', 'creek', 'cricket', 'crocus', 'crow', 'cypress', 'daffodil', 'daisy',
  'dolphin', 'dove', 'dragonfly', 'duckling', 'dune', 'eagle', 'egret', 'elk',
  'elm', 'ember', 'ermine', 'falcon', 'fawn', 'feather', 'fennel', 'fern',
  'ferret', 'finch', 'firefly', 'fjord', 'flamingo', 'flint', 'fox', 'gazelle',
  'gecko', 'ginger', 'glacier', 'glade', 'gopher', 'granite', 'grove', 'gull',
  'harbor', 'hare', 'hawk', 'hazel', 'hedgehog', 'hemlock', 'heron', 'hibiscus',
  'hilltop', 'hollow', 'honeybee', 'horizon', 'hummingbird', 'ibis', 'iguana', 'iris',
  'island', 'ivy', 'jay', 'juniper', 'kayak', 'kelp', 'kestrel', 'kettle',
  'kingfisher', 'kite', 'kiwi', 'koala', 'lagoon', 'lantern', 'larch', 'lark',
  'laurel', 'lavender', 'lemur', 'lichen', 'lilac', 'lily', 'linden', 'llama',
  'loon', 'lotus', 'lynx', 'magpie', 'mallard', 'mango', 'maple', 'marigold',
  'marmot', 'marten', 'meadow', 'meerkat', 'melon', 'minnow', 'mocha', 'moose',
  'moss', 'muffin', 'narwhal', 'nectar', 'newt', 'nutmeg', 'oak', 'oat',
  'ocelot', 'olive', 'orchid', 'oriole', 'osprey', 'otter', 'owl', 'panda',
  'pansy', 'papaya', 'parrot', 'peach', 'pebble', 'pelican', 'penguin', 'peony',
  'pepper', 'perch', 'petrel', 'pheasant', 'pika', 'pine', 'pinecone', 'pipit',
  'plover', 'plum', 'poncho', 'pond', 'poplar', 'poppy', 'porpoise', 'possum',
  'prairie', 'pretzel', 'puffin', 'quail', 'quartz', 'quince', 'quokka', 'rabbit',
  'raccoon', 'radish', 'raindrop', 'raven', 'redwood', 'reed', 'ridge', 'river',
  'robin', 'rowan', 'saffron', 'sage', 'salmon', 'sandpiper', 'sapling', 'seal',
  'sequoia', 'serval', 'shell', 'shore', 'skiff', 'skylark', 'sloth', 'snowdrop',
  'sorrel', 'sparrow', 'spruce', 'squirrel', 'starfish', 'starling', 'stork', 'stream',
  'summit', 'sunbeam', 'sunflower', 'swallow', 'swan', 'sycamore', 'tangerine', 'tapir',
  'teal', 'terrapin', 'thistle', 'thrush', 'thyme', 'timber', 'toad', 'topaz',
  'toucan', 'trail', 'trillium', 'trout', 'tulip', 'tundra', 'turnip', 'turtle',
  'urchin', 'valley', 'verbena', 'violet', 'vole', 'waffle', 'wagtail', 'wallaby',
  'walnut', 'walrus', 'warbler', 'weasel', 'whale', 'wheat', 'whippet', 'willow',
  'wombat', 'woodchuck', 'woodpecker', 'wren', 'yarrow', 'yucca', 'zebra', 'zinnia',
]

// Phonetic syllable building blocks for crisp, brandable, pronounceable handles
const ONSETS = [
  'b', 'br', 'c', 'ch', 'cl', 'cr', 'd', 'dr', 'f', 'fl', 'fr', 'g', 'gl', 'gr',
  'h', 'j', 'k', 'kl', 'kr', 'l', 'm', 'n', 'p', 'pl', 'pr', 'qu', 'r', 's',
  'sc', 'sh', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 't', 'th', 'tr', 'v',
  'vr', 'w', 'wr', 'z',
] as const

const VOWELS = ['a', 'e', 'i', 'o', 'u', 'ae', 'ai', 'ea', 'ei', 'ia', 'io', 'oa', 'ou'] as const
const SIMPLE_VOWELS = ['a', 'e', 'i', 'o', 'u'] as const

const MEDIALS = [
  'b', 'c', 'd', 'f', 'g', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x', 'z',
  'ld', 'lm', 'lt', 'mb', 'nd', 'nk', 'nt', 'rb', 'rc', 'rd', 'rf', 'rk', 'rl',
  'rm', 'rn', 'rp', 'rt', 'rv', 'sk', 'sp', 'st', 'th', 'tr', 'vr',
] as const

const BRAND_ENDINGS = [
  'a', 'an', 'ar', 'as', 'ax', 'el', 'en', 'eo', 'er', 'es', 'ex', 'ia', 'ic',
  'in', 'io', 'is', 'ix', 'on', 'or', 'os', 'ox', 'ra', 'ri', 'ro', 'ta', 'to',
  'um', 'un', 'us', 'ux', 'yn', 'ys',
] as const

const BRAND_KEYWORD_SUFFIXES = [
  'a', 'ix', 'ox', 'io', 'ly', 'ify', 'ora', 'ara', 'en', 'er', 'ex', 'in',
  'is', 'on', 'os', 'ra', 'ry', 'sy', 'ta', 'ux', 'va', 'yn', 'za', 'hq',
] as const

const BURNER_TAGS = [
  'box', 'bin', 'drop', 'echo', 'grid', 'id', 'key', 'lane', 'line', 'link',
  'mail', 'mask', 'mesh', 'node', 'pass', 'ping', 'port', 'post', 'relay', 'ring',
  'route', 'safe', 'seal', 'slot', 'tag', 'tray', 'unit', 'vault', 'wire', 'zone',
] as const

const BLOCKED_SUBSTRINGS = [
  'ass', 'cum', 'fag', 'fuk', 'fuc', 'kok', 'nig', 'pis', 'sex', 'shi', 'tit', 'wtf',
]

// --- Helpers ---------------------------------------------------------------

function pick<T>(arr: readonly T[]): T {
  return arr[getSecureRandomInt(arr.length)]
}

function capitalize(word: string): string {
  if (!word) return ''
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
}

export function sanitizeKeyword(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)
}

/**
 * Generate a numeric suffix that deliberately skips 1940–2029 for 4-digit mode
 * so generated handles never look like a birth year or signup year.
 */
export function generateNumberSuffix(mode: NumberMode): string {
  switch (mode) {
    case 'none':
      return ''
    case '2':
      return String(10 + getSecureRandomInt(90))
    case '3':
      return String(100 + getSecureRandomInt(900))
    case '4': {
      // 1000..1939 (940 values) + 2030..9999 (7970 values) = 8910 values
      const n = getSecureRandomInt(8910)
      return String(n < 940 ? 1000 + n : 2030 + (n - 940))
    }
  }
}

function generateShortTag(len: number): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789' // unambiguous lowercase+digits
  let out = ''
  for (let i = 0; i < len; i++) {
    out += alphabet[getSecureRandomInt(alphabet.length)]
  }
  return out
}

function generatePronounceableWord(minLen = 6, maxLen = 10): string {
  for (let attempt = 0; attempt < 24; attempt++) {
    const syllables = maxLen <= 6 ? 2 : getSecureRandomInt(2) === 0 ? 2 : 3
    let word = pick(ONSETS) + pick(SIMPLE_VOWELS)
    if (syllables === 3) {
      word += pick(MEDIALS) + pick(SIMPLE_VOWELS)
    }
    word += pick(MEDIALS) + pick(BRAND_ENDINGS)

    // Keep syllables crisp and smooth: avoid 3+ consonant runs or double letters
    if (/(.)\1/.test(word)) continue
    if (/[bcdfghjklmnpqrstvwxz]{3,}/.test(word)) continue
    if (word.length < minLen || word.length > maxLen) continue
    if (BLOCKED_SUBSTRINGS.some((bad) => word.includes(bad))) continue
    return word
  }

  // Fallback guaranteed within bounds
  const fallback = `${pick(ONSETS)}${pick(VOWELS)}${pick(MEDIALS)}${pick(BRAND_ENDINGS)}`
  return fallback.slice(0, Math.max(minLen, maxLen))
}

function applyCasing(parts: string[], caseStyle: UsernameCase, allowsUppercase: boolean): string[] {
  const effectiveCase: UsernameCase = allowsUppercase ? caseStyle : 'lower'
  switch (effectiveCase) {
    case 'lower':
      return parts.map((p) => p.toLowerCase())
    case 'upper':
      return parts.map((p) => p.toUpperCase())
    case 'camel':
      return parts.map((p, idx) => (idx === 0 ? p.toLowerCase() : capitalize(p)))
    case 'pascal':
    default:
      return parts.map((p) => capitalize(p))
  }
}

function pickFromPair(
  firstPool: readonly string[],
  secondPool: readonly string[],
  alliterate: boolean,
  maxCombinedLen: number,
  seedWord: string,
  keywordPosition: KeywordPosition,
): [string, string] {
  const seed = seedWord.toLowerCase()

  if (seed) {
    const useStart =
      keywordPosition === 'start'
        ? true
        : keywordPosition === 'end'
          ? false
          : getSecureRandomInt(2) === 0
    const partnerPool = useStart ? secondPool : firstPool
    const budget = Math.max(3, maxCombinedLen - seed.length)
    const fitting = partnerPool.filter((w) => w.length <= budget && w !== seed)
    const pool = fitting.length > 0 ? fitting : partnerPool

    if (alliterate && seed.length > 0) {
      const initial = seed[0]
      const matching = pool.filter((w) => w[0] === initial)
      if (matching.length > 0) {
        const chosen = pick(matching)
        return useStart ? [seed, chosen] : [chosen, seed]
      }
    }

    const chosen = pick(pool)
    return useStart ? [seed, chosen] : [chosen, seed]
  }

  // No seed word: pick a natural 2-word pair fitting within the length budget
  if (alliterate) {
    // Pick a letter that exists in both pools with words fitting budget
    for (let attempt = 0; attempt < 20; attempt++) {
      const w1 = pick(firstPool)
      const rem = maxCombinedLen - w1.length
      if (rem < 3) continue
      const candidates = secondPool.filter((w) => w[0] === w1[0] && w.length <= rem && w !== w1)
      if (candidates.length > 0) {
        return [w1, pick(candidates)]
      }
    }
  }

  for (let attempt = 0; attempt < 24; attempt++) {
    const w1 = pick(firstPool)
    const rem = maxCombinedLen - w1.length
    if (rem < 3) continue
    const candidates = secondPool.filter((w) => w.length <= rem && w !== w1)
    if (candidates.length > 0) {
      return [w1, pick(candidates)]
    }
  }

  // Shortest-word fallback for very tight caps (e.g. 8–10 chars)
  const short1 = firstPool.filter((w) => w.length <= Math.max(4, Math.floor(maxCombinedLen / 2)))
  const short2 = secondPool.filter((w) => w.length <= Math.max(4, Math.ceil(maxCombinedLen / 2)))
  const w1 = pick(short1.length > 0 ? short1 : firstPool)
  const w2 = pick(short2.length > 0 ? short2 : secondPool)
  return [w1, w2]
}

export function normalizeOptionsForPlatform(options: UsernameOptions): UsernameOptions {
  const rule = PLATFORM_MAP[options.platform] ?? PLATFORM_MAP.any
  const separator = rule.allowedSeparators.includes(options.separator)
    ? options.separator
    : rule.defaultSeparator
  const caseStyle = rule.allowsUppercase ? options.caseStyle : 'lower'
  const maxLength = Math.max(rule.minLength, Math.min(options.maxLength, rule.maxLength))
  return {
    ...options,
    separator,
    caseStyle,
    maxLength,
  }
}

export function applyPlatformPreset(current: UsernameOptions, platformId: PlatformId): UsernameOptions {
  const rule = PLATFORM_MAP[platformId] ?? PLATFORM_MAP.any
  const nextMax =
    platformId === 'any'
      ? Math.max(12, Math.min(current.maxLength, 24))
      : Math.min(rule.maxLength, platformId === 'github' ? 24 : rule.maxLength)

  return {
    ...current,
    platform: platformId,
    separator: rule.defaultSeparator,
    caseStyle: rule.defaultCase,
    style: platformId === 'any' ? current.style : rule.defaultStyle,
    numberMode: platformId === 'any' ? current.numberMode : rule.defaultNumbers,
    maxLength: nextMax,
  }
}

function assembleParts(
  rawWords: string[],
  numSuffix: string,
  separator: UsernameSeparator,
  caseStyle: UsernameCase,
  rule: PlatformRule,
  maxLength: number,
): string {
  const cased = applyCasing(rawWords, caseStyle, rule.allowsUppercase)
  const parts = [...cased]

  // Roblox allows at most ONE underscore total — avoid joining a 3rd part with `_`
  const joinWithSep = (items: string[]): string => {
    if (!separator) return items.join('')
    if (rule.id === 'roblox' && separator === '_' && items.length > 2) {
      return `${items[0]}_${items.slice(1).join('')}`
    }
    return items.join(separator)
  }

  let candidate = ''
  if (numSuffix) {
    // Only separate digits when a separator is active AND it fits the platform/budget cleanly
    const withSep = separator && rule.id !== 'roblox' ? joinWithSep([...parts, numSuffix]) : `${joinWithSep(parts)}${numSuffix}`
    candidate = withSep.length <= maxLength ? withSep : `${joinWithSep(parts)}${numSuffix}`
  } else {
    candidate = joinWithSep(parts)
  }

  if (candidate.length > maxLength) {
    // Trim cleanly while keeping numeric suffix intact and respecting separator rules
    const suffixLen = numSuffix.length
    const headBudget = Math.max(rule.minLength, maxLength - suffixLen)
    let head = joinWithSep(parts).slice(0, headBudget)
    head = head.replace(/[._-]+$/g, '')
    if (!head) {
      head = cased[0].slice(0, Math.max(rule.minLength, headBudget))
    }
    candidate = `${head}${numSuffix}`
  }

  // Final platform-safety cleanup (never start/end with separator, no double dots/hyphens)
  candidate = candidate
    .replace(/\.{2,}/g, '.')
    .replace(/--+/g, '-')
    .replace(/^[._-]+/, '')
    .replace(/[._-]+$/, '')

  if (!rule.allowsUppercase) {
    candidate = candidate.toLowerCase()
  }

  // Ensure Xbox/PSN starts with a letter
  if ((rule.id === 'xbox' || rule.id === 'psn') && !/^[a-zA-Z]/.test(candidate)) {
    candidate = `a${candidate.slice(0, maxLength - 1)}`
  }

  // Ensure minimum length
  while (candidate.length < rule.minLength) {
    candidate += generateShortTag(1)
  }

  return candidate.slice(0, maxLength)
}

export function generateUsername(rawOptions: UsernameOptions): string {
  const opts = normalizeOptionsForPlatform(rawOptions)
  const rule = PLATFORM_MAP[opts.platform] ?? PLATFORM_MAP.any
  const seed = sanitizeKeyword(opts.keyword)
  const numSuffix = generateNumberSuffix(opts.numberMode)
  const sep = opts.separator

  // Compute remaining character budget for word components
  const numOverhead = numSuffix ? numSuffix.length + (sep && rule.id !== 'roblox' ? 1 : 0) : 0
  const sepOverhead = sep ? 1 : 0
  const wordBudget = Math.max(6, opts.maxLength - numOverhead - sepOverhead)

  for (let attempt = 0; attempt < 16; attempt++) {
    let words: string[] = []

    switch (opts.style) {
      case 'gaming': {
        words = pickFromPair(
          GAMING_ADJECTIVES,
          GAMING_NOUNS,
          opts.alliterate,
          wordBudget,
          seed,
          opts.keywordPosition,
        )
        break
      }

      case 'professional': {
        if (seed) {
          const useStart =
            opts.keywordPosition === 'start'
              ? true
              : opts.keywordPosition === 'end'
                ? false
                : getSecureRandomInt(3) !== 0 // slightly prefer `seed-labs` / `seed_dev`
          const pool = useStart ? PRO_MODIFIERS : PRO_ROOTS
          const rem = Math.max(2, wordBudget - seed.length)
          const fitting = pool.filter((w) => w.length <= rem && w !== seed.toLowerCase())
          const chosen = pick(fitting.length > 0 ? fitting : pool)
          words = useStart ? [seed, chosen] : [chosen, seed]
        } else {
          // 70% root + modifier (`meridian-labs`, `cedar_dev`), 30% modifier + root (`dev-harbor`)
          const rootFirst = getSecureRandomInt(10) < 7
          words = rootFirst
            ? pickFromPair(PRO_ROOTS, PRO_MODIFIERS, opts.alliterate, wordBudget, '', 'auto')
            : pickFromPair(PRO_MODIFIERS, PRO_ROOTS, opts.alliterate, wordBudget, '', 'auto')
        }
        break
      }

      case 'memorable': {
        words = pickFromPair(
          MEMORABLE_ADJECTIVES,
          MEMORABLE_NOUNS,
          opts.alliterate,
          wordBudget,
          seed,
          opts.keywordPosition,
        )
        break
      }

      case 'brandable': {
        if (seed) {
          const mode = opts.keywordPosition === 'end' ? 1 : opts.keywordPosition === 'start' ? 0 : getSecureRandomInt(2)
          if (mode === 0) {
            const suffix = pick(BRAND_KEYWORD_SUFFIXES)
            words = [`${seed.toLowerCase()}${suffix}`]
          } else {
            const prefix = generatePronounceableWord(3, Math.max(4, Math.min(6, wordBudget - seed.length)))
            words = [`${prefix}${seed.toLowerCase()}`]
          }
        } else {
          const targetMax = Math.min(10, Math.max(6, opts.maxLength - numSuffix.length))
          const targetMin = Math.min(6, targetMax)
          words = [generatePronounceableWord(targetMin, targetMax)]
        }
        break
      }

      case 'burner': {
        if (seed) {
          const tag = generateShortTag(Math.min(6, Math.max(4, wordBudget - seed.length)))
          words = opts.keywordPosition === 'end' ? [tag, seed] : [seed, tag]
        } else {
          const variant = getSecureRandomInt(3)
          if (variant === 0) {
            // Neutral adjective + nature noun + short tag/digits (email-alias style)
            words = pickFromPair(MEMORABLE_ADJECTIVES, MEMORABLE_NOUNS, opts.alliterate, wordBudget, '', 'auto')
          } else if (variant === 1) {
            // Neutral root + random unambiguous tag (`relay.k7m4x2`)
            const root = pick(BURNER_TAGS)
            const tagLen = Math.max(4, Math.min(8, wordBudget - root.length))
            words = [root, generateShortTag(tagLen)]
          } else {
            // Pure word + random tag (`cobalt-7m4x9k`)
            const root = pick(PRO_ROOTS)
            const tagLen = Math.max(4, Math.min(6, wordBudget - root.length))
            words = [root, generateShortTag(tagLen)]
          }
        }
        break
      }
    }

    // For brandable single-word handles with numbers, don't inject a separator before digits unless user chose one
    const effectiveSep = opts.style === 'brandable' && words.length === 1 ? sep : sep
    const result = assembleParts(words, numSuffix, effectiveSep, opts.caseStyle, rule, opts.maxLength)
    if (rule.validate(result)) {
      return result
    }
  }

  // Guaranteed platform-valid fallback
  const fallbackWord = generatePronounceableWord(
    Math.max(rule.minLength, 5),
    Math.min(rule.maxLength, Math.max(6, opts.maxLength - numSuffix.length)),
  )
  return assembleParts([fallbackWord], numSuffix, '', opts.caseStyle, rule, opts.maxLength)
}

export function generateUsernameBatch(options: UsernameOptions, count: number): string[] {
  const results: string[] = []
  const seen = new Set<string>()
  const maxAttempts = count * 12

  for (let i = 0; i < maxAttempts && results.length < count; i++) {
    const handle = generateUsername(options)
    const key = handle.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      results.push(handle)
    }
  }

  while (results.length < count) {
    results.push(generateUsername(options))
  }

  return results
}

export function getCompatiblePlatforms(username: string): PlatformRule[] {
  if (!username) return []
  return CONCRETE_PLATFORMS.filter((p) => p.validate(username))
}

export function estimateCombinations(rawOptions: UsernameOptions): number {
  const opts = normalizeOptionsForPlatform(rawOptions)
  const seed = sanitizeKeyword(opts.keyword)
  const numFactor =
    opts.numberMode === 'none' ? 1 : opts.numberMode === '2' ? 90 : opts.numberMode === '3' ? 900 : 8910
  const posFactor = seed && opts.keywordPosition === 'auto' ? 2 : 1

  let base = 1
  switch (opts.style) {
    case 'gaming':
      base = seed
        ? Math.round(((GAMING_ADJECTIVES.length + GAMING_NOUNS.length) / 2) * posFactor)
        : GAMING_ADJECTIVES.length * GAMING_NOUNS.length
      break
    case 'professional':
      base = seed
        ? Math.round(((PRO_ROOTS.length + PRO_MODIFIERS.length) / 2) * posFactor)
        : PRO_ROOTS.length * PRO_MODIFIERS.length * 2
      break
    case 'memorable':
      base = seed
        ? Math.round(((MEMORABLE_ADJECTIVES.length + MEMORABLE_NOUNS.length) / 2) * posFactor)
        : MEMORABLE_ADJECTIVES.length * MEMORABLE_NOUNS.length
      break
    case 'brandable':
      base = seed
        ? BRAND_KEYWORD_SUFFIXES.length + ONSETS.length * SIMPLE_VOWELS.length * 8
        : ONSETS.length * SIMPLE_VOWELS.length * MEDIALS.length * BRAND_ENDINGS.length * 4
      break
    case 'burner':
      base = seed
        ? Math.pow(31, 5) * posFactor
        : (BURNER_TAGS.length + PRO_ROOTS.length) * Math.pow(31, 5)
      break
  }

  if (opts.alliterate && opts.style !== 'brandable') {
    base = Math.max(12, Math.round(base / 18))
  }

  return Math.max(1, Math.round(base * numFactor))
}

export function formatCombinations(count: number): string {
  if (count >= 1e12) return `${(count / 1e12).toFixed(1)} trillion`
  if (count >= 1e9) return `${(count / 1e9).toFixed(1)} billion`
  if (count >= 1e6) return `${(count / 1e6).toFixed(1)} million`
  if (count >= 1e4) return `${Math.round(count / 1e3).toLocaleString('en-US')}k`
  return count.toLocaleString('en-US')
}

export function getVocabularySize(style: UsernameStyle): string {
  switch (style) {
    case 'gaming':
      return `${GAMING_ADJECTIVES.length + GAMING_NOUNS.length} curated words`
    case 'professional':
      return `${PRO_ROOTS.length + PRO_MODIFIERS.length} dev & brand roots`
    case 'memorable':
      return `${MEMORABLE_ADJECTIVES.length + MEMORABLE_NOUNS.length} vivid words`
    case 'brandable':
      return `${ONSETS.length + MEDIALS.length + BRAND_ENDINGS.length} phonetic roots`
    case 'burner':
      return `${MEMORABLE_ADJECTIVES.length + MEMORABLE_NOUNS.length + PRO_ROOTS.length}+ roots + CSPRNG tags`
  }
}
