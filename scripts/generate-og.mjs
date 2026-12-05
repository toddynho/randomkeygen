import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'

let Resvg
try {
  ;({ Resvg } = await import('@resvg/resvg-js'))
} catch {
  console.error(
    'Missing optional OG renderer @resvg/resvg-js.\n' +
      'Run: npm install --no-save @resvg/resvg-js && npm run generate:og'
  )
  process.exit(1)
}

const ROOT = process.cwd()
const OUT_DIR = path.join(ROOT, 'public', 'og')

const FONT_WOFF_PATHS = [
  'node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-400-normal.woff',
  'node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff',
  'node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-600-normal.woff',
  'node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff',
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff',
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff',
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff',
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff',
]

/**
 * Unpack a WOFF 1.0 font buffer into a raw TrueType/OpenType SFNT buffer
 * so @resvg/resvg-js can load exact @fontsource webfonts on any OS.
 */
function woffToSfnt(woffBuf) {
  if (woffBuf.toString('ascii', 0, 4) !== 'wOFF') {
    throw new Error('Expected WOFF 1.0 font file')
  }
  const flavor = woffBuf.readUInt32BE(4)
  const numTables = woffBuf.readUInt16BE(12)
  const totalSfntSize = woffBuf.readUInt32BE(16)

  const out = Buffer.alloc(totalSfntSize)
  out.writeUInt32BE(flavor, 0)
  out.writeUInt16BE(numTables, 4)

  let maxPow2 = 1
  let entrySelector = 0
  while (maxPow2 * 2 <= numTables) {
    maxPow2 *= 2
    entrySelector += 1
  }
  out.writeUInt16BE(maxPow2 * 16, 6)
  out.writeUInt16BE(entrySelector, 8)
  out.writeUInt16BE(numTables * 16 - maxPow2 * 16, 10)

  let dataOffset = 12 + numTables * 16
  for (let i = 0; i < numTables; i += 1) {
    const rec = 44 + i * 20
    const tag = woffBuf.subarray(rec, rec + 4)
    const offset = woffBuf.readUInt32BE(rec + 4)
    const compLen = woffBuf.readUInt32BE(rec + 8)
    const origLen = woffBuf.readUInt32BE(rec + 12)
    const checksum = woffBuf.readUInt32BE(rec + 16)

    const raw =
      compLen < origLen
        ? zlib.inflateSync(woffBuf.subarray(offset, offset + compLen))
        : woffBuf.subarray(offset, offset + origLen)

    const outRec = 12 + i * 16
    tag.copy(out, outRec)
    out.writeUInt32BE(checksum, outRec + 4)
    out.writeUInt32BE(dataOffset, outRec + 8)
    out.writeUInt32BE(origLen, outRec + 12)
    raw.copy(out, dataOffset)
    dataOffset += (origLen + 3) & ~3
  }
  return out
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Render syntax-colored monospace <tspan> runs matching RandomKeygen's
 * .syn-d (#2456c9) and .syn-s (#c2410c) light-glass syntax tokens.
 */
function renderSyntaxSpans(snippet) {
  const runs = []
  let currentType = null
  let currentText = ''

  for (const ch of snippet) {
    let type = 'letter'
    if (ch >= '0' && ch <= '9') {
      type = 'digit'
    } else if (!/[a-zA-Z ]/.test(ch)) {
      type = 'symbol'
    }
    if (type !== currentType) {
      if (currentText) runs.push({ type: currentType, text: currentText })
      currentType = type
      currentText = ch
    } else {
      currentText += ch
    }
  }
  if (currentText) runs.push({ type: currentType, text: currentText })

  return runs
    .map(({ type, text }) => {
      const fill =
        type === 'digit' ? '#2456c9' : type === 'symbol' ? '#c2410c' : '#1a1a1e'
      return `<tspan fill="${fill}">${escapeXml(text)}</tspan>`
    })
    .join('')
}

/**
 * Accent palettes subtly tinted per card while preserving the signature
 * pastel emerald / sky-blue / warm-cream frosted-glass mesh aesthetic.
 */
const ACCENTS = {
  emerald: {
    pillBg: 'rgba(23, 160, 111, 0.13)',
    pillStroke: 'rgba(23, 160, 111, 0.34)',
    pillText: '#0b6b4a',
    dot: '#17a06f',
    glowA: '#bfecdb',
    glowB: '#d4e0f8',
    glowC: '#f6ead7',
    glowD: '#ceeaf4',
  },
  developer: {
    pillBg: 'rgba(36, 86, 201, 0.11)',
    pillStroke: 'rgba(36, 86, 201, 0.30)',
    pillText: '#1e429f',
    dot: '#2456c9',
    glowA: '#c6e8e0',
    glowB: '#cad9fb',
    glowC: '#f4e8d8',
    glowD: '#cde7f7',
  },
  encryption: {
    pillBg: 'rgba(11, 107, 74, 0.12)',
    pillStroke: 'rgba(11, 107, 74, 0.32)',
    pillText: '#09593e',
    dot: '#0f8a5f',
    glowA: '#bae8d4',
    glowB: '#d6def8',
    glowC: '#efe5dc',
    glowD: '#c7e6ef',
  },
  guides: {
    pillBg: 'rgba(194, 65, 12, 0.10)',
    pillStroke: 'rgba(194, 65, 12, 0.28)',
    pillText: '#9a3412',
    dot: '#c2410c',
    glowA: '#c6ecdd',
    glowB: '#d8e2f8',
    glowC: '#f8e6ce',
    glowD: '#d4ebf5',
  },
}

const CARDS = [
  {
    slug: 'default',
    category: 'CRYPTOGRAPHIC TOOLKIT',
    title: 'RandomKeygen',
    subtitle: 'Free, browser-local passwords, API keys, UUIDs & encryption keys',
    snippetLabel: 'LOCAL WEB CRYPTO OUTPUT',
    badge: '77 TOOLS · ZERO TRACKING',
    snippet: 'K9#mP2$vL8@nQ4!xR7^wT5*zB3',
    route: 'randomkeygen.com',
    accent: 'emerald',
    meter: 8,
  },
  {
    slug: 'passwords',
    category: 'PASSWORDS',
    title: 'Password Generators',
    subtitle: 'Strong passwords, Diceware passphrases, PINs & WiFi credentials',
    snippetLabel: '16-CHAR RANDOM PASSWORD',
    badge: '104 BITS · 27 TOOLS',
    snippet: 'V7!qK4#mP9@tW2$nH6^xR8*c',
    route: 'randomkeygen.com/passwords',
    accent: 'emerald',
    meter: 8,
  },
  {
    slug: 'developer',
    category: 'DEVELOPER',
    title: 'Developer Generators',
    subtitle: 'API keys, JWT secrets, UUID v7, ULID, NanoID & full .env bundles',
    snippetLabel: 'API & TOKEN WORKBENCH',
    badge: '24 DEV TOOLS',
    snippet: 'key_prod_9f4a2c8e7b1d6034a5e9c2f8',
    route: 'randomkeygen.com/developer',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'encryption',
    category: 'ENCRYPTION',
    title: 'Encryption & Hashing',
    subtitle: 'Post-quantum ML-KEM, ML-DSA, SLH-DSA, X-Wing, AES-256, RSA & SSH',
    snippetLabel: 'POST-QUANTUM & SYMMETRIC',
    badge: 'CNSA 2.0 · 23 TOOLS',
    snippet: '4f9c2a7e1b8d3065e2a4c9f7b1d803e6',
    route: 'randomkeygen.com/encryption',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'guides',
    category: 'SECURITY GUIDES',
    title: 'Security Guides',
    subtitle: 'Practical playbooks for post-quantum crypto, passwords, JWTs & SSH',
    snippetLabel: 'EVIDENCE-BASED PLAYBOOKS',
    badge: '37 IN-DEPTH GUIDES',
    snippet: 'crypto.getRandomValues(new Uint8Array(32))',
    route: 'randomkeygen.com/guides',
    accent: 'guides',
    meter: 8,
  },
  {
    slug: 'wifi-password',
    category: 'PASSWORDS',
    title: 'WiFi Password Generator',
    subtitle: 'WPA2 & WPA3 wireless passwords with scannable WiFi QR code',
    snippetLabel: 'WPA3-SAE NETWORK KEY',
    badge: 'QR CODE INCLUDED',
    snippet: 'WIFI:T:WPA;S:Studio5G;P:H8#kM3$vP9@rT2;;',
    route: 'randomkeygen.com/wifi-password',
    accent: 'emerald',
    meter: 8,
  },
  {
    slug: 'uuid',
    category: 'IDENTIFIERS',
    title: 'UUID v4 Generator',
    subtitle: 'Cryptographically random RFC 4122 / 9562 UUIDs & GUIDs in bulk',
    snippetLabel: 'UUID VERSION 4 (RANDOM)',
    badge: '122 BITS RANDOM',
    snippet: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
    route: 'randomkeygen.com/uuid',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'uuid-v7',
    category: 'IDENTIFIERS',
    title: 'UUID v7 Generator',
    subtitle: 'Time-ordered RFC 9562 UUIDs with live bit anatomy & timestamp decoder',
    snippetLabel: 'UUID VERSION 7 (SORTABLE)',
    badge: '48-BIT MS + 74-BIT RAND',
    snippet: '0195f8a2-7b3c-7d4e-9a1b-4c8f2e6d0a35',
    route: 'randomkeygen.com/uuid-v7',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'ulid',
    category: 'IDENTIFIERS',
    title: 'ULID Generator',
    subtitle: 'Sortable 26-char Crockford Base32 IDs with monotonic mode & decoder',
    snippetLabel: 'CROCKFORD BASE32 ULID',
    badge: '48-BIT MS + 80-BIT RAND',
    snippet: '01JQG8M4K2V7N9P3R5T8W1X4Y6',
    route: 'randomkeygen.com/ulid',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'nanoid',
    category: 'IDENTIFIERS',
    title: 'NanoID Generator',
    subtitle: 'Compact URL-safe unique IDs with collision probability calculator',
    snippetLabel: '21-CHAR URL-SAFE NANOID',
    badge: '126 BITS · UNBIASED',
    snippet: 'V1StGXR8_Z5jdHi6B-myT',
    route: 'randomkeygen.com/nanoid',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'password',
    category: 'PASSWORDS',
    title: 'Secure Password Generator',
    subtitle: 'Random passwords, passphrases, pronounceable & memorable modes',
    snippetLabel: 'CSPRNG PASSWORD OUTPUT',
    badge: '128+ BITS · CSV EXPORT',
    snippet: 'Tr8#mK2$pV9!nQ5@xL4^wB7*',
    route: 'randomkeygen.com/password',
    accent: 'emerald',
    meter: 8,
  },
  {
    slug: 'api-key',
    category: 'DEVELOPER',
    title: 'API Key Generator',
    subtitle: 'Production API keys with custom prefixes, encodings & lengths',
    snippetLabel: 'PREFIXED BEARER API KEY',
    badge: '256-BIT CSPRNG',
    snippet: 'key_prod_4eC39HqLyjWDarjtT1zdp7dc',
    route: 'randomkeygen.com/api-key',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'jwt-secret',
    category: 'DEVELOPER',
    title: 'JWT Secret Generator',
    subtitle: 'HS256, HS384, HS512, RS256 & ES256 signing secrets & key pairs',
    snippetLabel: 'HS256 SIGNING SECRET',
    badge: '256-BIT BASE64URL',
    snippet: 'JWT_SECRET=7kR9mP2vL8nQ4xT5wB3cF6hJ1zD0gS',
    route: 'randomkeygen.com/jwt-secret',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'encryption-key',
    category: 'ENCRYPTION',
    title: 'Encryption Key Generator',
    subtitle: 'AES-128, AES-192 & AES-256 symmetric keys paired with random IVs',
    snippetLabel: 'AES-256 KEY + 96-BIT IV',
    badge: 'GCM / CBC READY',
    snippet: 'KEY=8d3a7f1c9e4b2065  IV=4a9f1c7e3b8d2054',
    route: 'randomkeygen.com/encryption-key',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'env-generator',
    category: 'DEVELOPER',
    title: '.env Secret Generator',
    subtitle: 'One-click .env.local secret bundles for Next.js, Django, Laravel & Rails',
    snippetLabel: '.ENV.LOCAL STACK BUNDLE',
    badge: '7 FRAMEWORK PRESETS',
    snippet: 'AUTH_SECRET=q8K2mV9pL4nR7xT1wB5cF3hJ0z==',
    route: 'randomkeygen.com/env-generator',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'totp-authenticator',
    category: '2FA & TOTP',
    title: 'TOTP Authenticator',
    subtitle: 'Live RFC 6238 2FA codes, Base32 secrets & scannable otpauth QR code',
    snippetLabel: 'RFC 6238 LIVE 2FA TOKEN',
    badge: '160-BIT BASE32 · QR',
    snippet: '482 917  ·  JBSWY3DPEHPK3PXP2K7M',
    route: 'randomkeygen.com/totp-authenticator',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'hash-generator',
    category: 'HASHING',
    title: 'Hash Generator & Verifier',
    subtitle: 'Local text & drag-and-drop file hashing for SHA-256, SHA-512 & MD5',
    snippetLabel: 'SHA-256 LOCAL DIGEST',
    badge: 'ZERO FILE UPLOADS',
    snippet: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4',
    route: 'randomkeygen.com/hash-generator',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'ssh-key',
    category: 'SSH & VPN',
    title: 'SSH Key Generator',
    subtitle: 'Ed25519 & RSA ssh-keygen command builder for GitHub, GitLab & servers',
    snippetLabel: 'OPENSSH ED25519 COMMAND',
    badge: 'ED25519 RECOMMENDED',
    snippet: 'ssh-keygen -t ed25519 -C "dev@host.io"',
    route: 'randomkeygen.com/ssh-key',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'wireguard-key',
    category: 'SSH & VPN',
    title: 'WireGuard Key Generator',
    subtitle: 'Curve25519 private, public & preshared VPN key generation commands',
    snippetLabel: 'CURVE25519 KEY PIPELINE',
    badge: 'WG GENKEY · PUBKEY',
    snippet: 'wg genkey | tee private.key | wg pubkey',
    route: 'randomkeygen.com/wireguard-key',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'passphrase',
    category: 'PASSWORDS',
    title: 'Passphrase Generator',
    subtitle: 'Memorable multi-word Diceware passphrases with custom separators',
    snippetLabel: '5-WORD PASSPHRASE OUTPUT',
    badge: '64+ BITS · EFF WORDLIST',
    snippet: 'correct-timber-galaxy-prism-velvet',
    route: 'randomkeygen.com/passphrase',
    accent: 'emerald',
    meter: 8,
  },
  {
    slug: 'diceware-password-generator',
    category: 'PASSWORDS',
    title: 'Diceware Generator',
    subtitle: 'Official EFF 7,776-word 5-dice passphrases with live roll lookup',
    snippetLabel: 'EFF LONG WORDLIST (5 DICE)',
    badge: '12.92 BITS / WORD',
    snippet: '41256 · compass-harbor-quartz-cedar-orbit',
    route: 'randomkeygen.com/diceware-password-generator',
    accent: 'emerald',
    meter: 8,
  },
  {
    slug: 'password-crack-time-calculator',
    category: 'PASSWORDS',
    title: 'KDF Crack Time Calculator',
    subtitle: 'Compare Argon2id, PBKDF2, bcrypt & 2SKD offline attack resistance',
    snippetLabel: 'OFFLINE GPU CLUSTER MODEL',
    badge: 'ARGON2ID · PBKDF2 · 2SKD',
    snippet: 'Argon2id (64MiB, t=3)  ->  4.2M years',
    route: 'randomkeygen.com/password-crack-time-calculator',
    accent: 'emerald',
    meter: 8,
  },
  {
    slug: '1password-vs-bitwarden',
    category: 'SECURITY GUIDE',
    title: '1Password vs Bitwarden',
    subtitle: 'Secret Key + 2SKD vs Argon2id, self-hosting, CLI/SSH & real pricing',
    snippetLabel: '2026 TECHNICAL COMPARISON',
    badge: '2SKD VS ARGON2ID',
    snippet: '2SKD (128-bit Secret Key)  vs  Argon2id',
    route: 'randomkeygen.com/guides/1password-vs-bitwarden',
    accent: 'guides',
    meter: 8,
  },
  {
    slug: 'password-manager-cryptography',
    category: 'SECURITY GUIDE',
    title: 'Password Manager Cryptography',
    subtitle: 'Argon2id vs PBKDF2, 2SKD Secret Keys, AES-GCM, XChaCha20 & SRP auth',
    snippetLabel: 'VAULT KEY HIERARCHY',
    badge: 'AES-GCM · XCHACHA20',
    snippet: 'Master + Salt -> KDF -> Vault Key -> AEAD',
    route: 'randomkeygen.com/guides/password-manager-cryptography',
    accent: 'guides',
    meter: 8,
  },
  {
    slug: 'passkeys-vs-passwords',
    category: 'SECURITY GUIDE',
    title: 'Passkeys vs Passwords',
    subtitle: 'FIDO2/WebAuthn internals, synced vs hardware keys & vault recovery',
    snippetLabel: 'FIDO2 / WEBAUTHN CHALLENGE',
    badge: 'PHISHING-RESISTANT',
    snippet: 'ES256(rpId, challenge) -> assertion.sig',
    route: 'randomkeygen.com/guides/passkeys-vs-passwords',
    accent: 'guides',
    meter: 8,
  },
  {
    slug: 'ml-kem-key',
    category: 'POST-QUANTUM',
    title: 'ML-KEM Key Generator',
    subtitle: 'FIPS 203 (Kyber) ML-KEM-512/768/1024 with RFC 9935 OpenSSL 3.5+ PEM',
    snippetLabel: 'FIPS 203 · CNSA 2.0 KEM',
    badge: 'ML-KEM-1024 · LEVEL 5',
    snippet: 'OID 2.16.840.1.101.3.4.4.3 · 1568 B ek',
    route: 'randomkeygen.com/ml-kem-key',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'ml-dsa-key',
    category: 'POST-QUANTUM',
    title: 'ML-DSA Signing Keys',
    subtitle: 'FIPS 204 (Dilithium) ML-DSA-44/65/87 with RFC 9881 OpenSSL 3.5+ PEM',
    snippetLabel: 'FIPS 204 · CNSA 2.0 SIG',
    badge: 'ML-DSA-87 · LEVEL 5',
    snippet: 'OID 2.16.840.1.101.3.4.3.19 · 4627 B sig',
    route: 'randomkeygen.com/ml-dsa-key',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'slh-dsa-key',
    category: 'POST-QUANTUM',
    title: 'SLH-DSA Hash-Based Keys',
    subtitle: 'FIPS 205 (SPHINCS+) stateless hash-only signatures · zero lattice risk',
    snippetLabel: 'FIPS 205 · RFC 9909 PEM',
    badge: 'SHA-2 & SHAKE256',
    snippet: 'SLH-DSA-SHA2-256f · 64 B pk · 49.9 KB sig',
    route: 'randomkeygen.com/slh-dsa-key',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'xwing-key',
    category: 'POST-QUANTUM',
    title: 'X-Wing Hybrid KEM',
    subtitle: 'ML-KEM-768 + X25519 & ML-KEM-1024 + P-384 defense-in-depth key exchange',
    snippetLabel: 'IETF HYBRID KEM · 32 B SEED',
    badge: 'ML-KEM + ECC HYBRID',
    snippet: 'X-Wing(ML-KEM-768 || X25519) -> 32 B key',
    route: 'randomkeygen.com/xwing-key',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'post-quantum-cryptography',
    category: 'SECURITY GUIDE',
    title: 'Post-Quantum Cryptography',
    subtitle: 'Dec 2026 NSA advisory breakdown: what is at risk vs. already safe',
    snippetLabel: 'DEVELOPER RISK MATRIX',
    badge: '2026 PQC GUIDE',
    snippet: 'RSA/ECC -> ML-KEM/ML-DSA · AES-256 Safe',
    route: 'randomkeygen.com/guides/post-quantum-cryptography',
    accent: 'guides',
    meter: 8,
  },
  {
    slug: 'cnsa-2-migration-guide',
    category: 'SECURITY GUIDE',
    title: 'CNSA 2.0 Migration Guide',
    subtitle: 'NSA PP-26-4956 checklist, 2027-2035 deadlines, OIDs & OpenSSL 3.5+',
    snippetLabel: 'CNSA 2.0 ALGORITHM SUITE',
    badge: 'NSA PP-26-4956',
    snippet: 'ML-KEM-1024 · ML-DSA-87 · AES-256 · SHA-384',
    route: 'randomkeygen.com/guides/cnsa-2-migration-guide',
    accent: 'guides',
    meter: 8,
  },
  {
    slug: 'ml-kem-vs-ml-dsa-vs-slh-dsa',
    category: 'SECURITY GUIDE',
    title: 'ML-KEM vs ML-DSA vs SLH-DSA',
    subtitle: 'Wire budgets, key & signature sizes, lattice vs hash-only & X-Wing',
    snippetLabel: 'PQC BYTE BUDGET MATRIX',
    badge: 'FIPS 203 · 204 · 205',
    snippet: 'ML-KEM 1.5KB | ML-DSA 4.6KB | SLH-DSA 29KB',
    route: 'randomkeygen.com/guides/ml-kem-vs-ml-dsa-vs-slh-dsa',
    accent: 'guides',
    meter: 8,
  },
  {
    slug: 'psk-generator',
    category: 'ENCRYPTION',
    title: 'Pre-Shared Key (PSK)',
    subtitle: 'IPsec/IKEv2, WireGuard wg genpsk, WPA3 & RFC 8784 post-quantum PSKs',
    snippetLabel: '256-BIT VPN PRESHARED KEY',
    badge: 'IPSEC · WIREGUARD',
    snippet: 'v7Kp2mQ9xL4rT8nH3wB6yC1zF5jD0aE2gS9uM4k=',
    route: 'randomkeygen.com/psk-generator',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'random-hex',
    category: 'ENCRYPTION',
    title: 'Random Hex Generator',
    subtitle: 'Cryptographic 16, 32, 64 & 128-char hex strings with 0x & colon modes',
    snippetLabel: '256-BIT HEXADECIMAL KEY',
    badge: '64 HEX CHARS · 32 B',
    snippet: '9f4a2c8e7b1d6034a5e9c2f81b4d70a3e6c9f2',
    route: 'randomkeygen.com/random-hex',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'openssl-rand-base64',
    category: 'ENCRYPTION',
    title: 'Base64 Key Generator',
    subtitle: 'Exact openssl rand -base64 32 output in Standard & URL-safe Base64',
    snippetLabel: 'OPENSSL RAND -BASE64 32',
    badge: '256-BIT · 44 CHARS',
    snippet: 'm8Pq3vR7xK2nL9tW4bH6yC1zF5jD0aE2gS9uM4k=',
    route: 'randomkeygen.com/openssl-rand-base64',
    accent: 'encryption',
    meter: 8,
  },
  {
    slug: 'random-token',
    category: 'DEVELOPER',
    title: 'Random Token Generator',
    subtitle: 'Opaque Bearer, Auth, CSRF, Session & URL-safe verification tokens',
    snippetLabel: '256-BIT URL-SAFE TOKEN',
    badge: 'BEARER · CSRF · AUTH',
    snippet: 'tok_9f4A2c8E7b1D6034a5E9c2F81b4D70a3e6C9',
    route: 'randomkeygen.com/random-token',
    accent: 'developer',
    meter: 8,
  },
  {
    slug: 'ed25519-key',
    category: 'ENCRYPTION',
    title: 'Ed25519 Key Generator',
    subtitle: 'RFC 8032 key pairs in OpenSSL PEM, EdDSA JWK, OpenSSH & raw bytes',
    snippetLabel: 'RFC 8410 PEM · RFC 8037 JWK',
    badge: '32 B PUB · 64 B SIG',
    snippet: '{"kty":"OKP","crv":"Ed25519","x":"..."}',
    route: 'randomkeygen.com/ed25519-key',
    accent: 'encryption',
    meter: 8,
  },
]

function buildSvg(card) {
  const palette = ACCENTS[card.accent] ?? ACCENTS.emerald
  const titleSize = card.title.length > 27 ? 45 : card.title.length > 24 ? 48 : 54
  const snippetSize = card.snippet.length > 40 ? 22 : card.snippet.length > 34 ? 24 : 27
  const pillWidth = Math.max(128, Math.round(card.category.length * 9.3 + 48))
  const pillX = 1096 - pillWidth
  const badgeWidth = Math.max(152, Math.round(card.badge.length * 8.2 + 34))
  const badgeX = 1072 - badgeWidth
  const footerPrefix =
    card.route.length > 36
      ? '100% client-side  ·  '
      : '100% client-side  ·  Web Crypto API  ·  '
  const footerFontSize = card.route.length > 48 ? 16.5 : 18.5

  // Build 8-segment entropy meter bars
  const meterBars = Array.from({ length: 8 }, (_, idx) => {
    const x = 900 + idx * 24
    const fill = idx < card.meter ? palette.dot : 'rgba(26, 26, 30, 0.12)'
    return `<rect x="${x}" y="527" width="18" height="6" rx="3" fill="${fill}" />`
  }).join('')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <!-- Pastel mesh gradients matching globals.css 9a/10a tokens -->
    <radialGradient id="mesh-a" cx="8%" cy="-4%" r="68%">
      <stop offset="0%" stop-color="${palette.glowA}" stop-opacity="0.96" />
      <stop offset="100%" stop-color="${palette.glowA}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="mesh-b" cx="94%" cy="10%" r="64%">
      <stop offset="0%" stop-color="${palette.glowB}" stop-opacity="0.92" />
      <stop offset="100%" stop-color="${palette.glowB}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="mesh-c" cx="62%" cy="54%" r="58%">
      <stop offset="0%" stop-color="${palette.glowC}" stop-opacity="0.80" />
      <stop offset="100%" stop-color="${palette.glowC}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="mesh-d" cx="18%" cy="98%" r="66%">
      <stop offset="0%" stop-color="${palette.glowD}" stop-opacity="0.90" />
      <stop offset="100%" stop-color="${palette.glowD}" stop-opacity="0" />
    </radialGradient>

    <!-- Frosted glass card fill -->
    <linearGradient id="glass-card" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.88" />
      <stop offset="55%" stop-color="#ffffff" stop-opacity="0.78" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.72" />
    </linearGradient>

    <!-- Emerald brand mark gradient -->
    <linearGradient id="brand-mark" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#17a06f" />
      <stop offset="100%" stop-color="#0b6b4a" />
    </linearGradient>

    <!-- Subtle decorative dot pattern -->
    <pattern id="dot-grid" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="14" cy="14" r="1.2" fill="#141828" fill-opacity="0.055" />
    </pattern>

    <!-- Card shadow -->
    <filter id="card-shadow" x="-6%" y="-6%" width="112%" height="118%">
      <feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#141828" flood-opacity="0.10" />
    </filter>

    <!-- Brand mark shadow -->
    <filter id="mark-shadow" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#0f8a5f" flood-opacity="0.30" />
    </filter>
  </defs>

  <!-- Mesh background -->
  <rect width="1200" height="630" fill="#eef0f5" />
  <rect width="1200" height="630" fill="url(#mesh-a)" />
  <rect width="1200" height="630" fill="url(#mesh-b)" />
  <rect width="1200" height="630" fill="url(#mesh-c)" />
  <rect width="1200" height="630" fill="url(#mesh-d)" />
  <rect width="1200" height="630" fill="url(#dot-grid)" />

  <!-- Outer frosted glass card -->
  <g filter="url(#card-shadow)">
    <rect x="52" y="44" width="1096" height="542" rx="28" fill="url(#glass-card)" stroke="#ffffff" stroke-opacity="0.92" stroke-width="2" />
  </g>
  <rect x="52" y="44" width="1096" height="542" rx="28" fill="none" stroke="#141828" stroke-opacity="0.07" stroke-width="1" />

  <!-- Top bar: Brand mark + RandomKeygen on left -->
  <g filter="url(#mark-shadow)">
    <rect x="104" y="88" width="44" height="44" rx="12" fill="url(#brand-mark)" />
  </g>
  <text x="126" y="121" text-anchor="middle" font-family="JetBrains Mono" font-size="28" font-weight="700" fill="#ffffff">*</text>
  <text x="164" y="119" font-family="Space Grotesk" font-size="26" font-weight="700" fill="#1a1a1e" letter-spacing="-0.5">RandomKeygen</text>

  <!-- Top bar: Category pill on right -->
  <rect x="${pillX}" y="90" width="${pillWidth}" height="40" rx="20" fill="${palette.pillBg}" stroke="${palette.pillStroke}" stroke-width="1.2" />
  <circle cx="${pillX + 20}" cy="110" r="4.5" fill="${palette.dot}" />
  <text x="${pillX + 34}" y="115" font-family="Space Grotesk" font-size="14" font-weight="700" fill="${palette.pillText}" letter-spacing="1.2">${escapeXml(card.category)}</text>

  <!-- Hero title + subtitle -->
  <text x="104" y="220" font-family="Space Grotesk" font-size="${titleSize}" font-weight="700" fill="#1a1a1e" letter-spacing="-1.4">${escapeXml(card.title)}</text>
  <text x="104" y="268" font-family="Space Grotesk" font-size="24" font-weight="400" fill="#464a56">${escapeXml(card.subtitle)}</text>

  <!-- Frosted monospace output preview card -->
  <rect x="104" y="314" width="992" height="148" rx="20" fill="#ffffff" fill-opacity="0.88" stroke="#141828" stroke-opacity="0.09" stroke-width="1.2" />
  <!-- Top row inside output card -->
  <circle cx="136" cy="348" r="5" fill="#17a06f" />
  <text x="150" y="353" font-family="Space Grotesk" font-size="13" font-weight="700" fill="#5e626d" letter-spacing="1.3">${escapeXml(card.snippetLabel)}</text>

  <!-- Right spec badge inside output card -->
  <rect x="${badgeX}" y="331" width="${badgeWidth}" height="32" rx="16" fill="rgba(23, 160, 111, 0.12)" />
  <text x="${badgeX + badgeWidth / 2}" y="352" text-anchor="middle" font-family="JetBrains Mono" font-size="12.5" font-weight="600" fill="#0b6b4a">${escapeXml(card.badge)}</text>

  <!-- Subtle divider inside output card -->
  <line x1="128" y1="378" x2="1072" y2="378" stroke="#141828" stroke-opacity="0.06" stroke-width="1" />

  <!-- Syntax-colored monospace value -->
  <text x="132" y="428" font-family="JetBrains Mono" font-size="${snippetSize}" font-weight="500" letter-spacing="-0.2">${renderSyntaxSpans(card.snippet)}</text>

  <!-- Card footer divider -->
  <line x1="104" y1="496" x2="1096" y2="496" stroke="#141828" stroke-opacity="0.08" stroke-width="1" />

  <!-- Footer left: trust line -->
  <circle cx="112" cy="530" r="5.5" fill="#17a06f" />
  <text x="128" y="536" font-family="Space Grotesk" font-size="${footerFontSize}" font-weight="500" fill="#464a56">${footerPrefix}<tspan font-weight="700" fill="#0b6b4a">${escapeXml(card.route)}</tspan></text>

  <!-- Footer right: 8-segment entropy meter -->
  ${meterBars}
</svg>`
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rkg-og-fonts-'))

  try {
    const fontFiles = FONT_WOFF_PATHS.map((relPath, idx) => {
      const absWoff = path.join(ROOT, relPath)
      if (!fs.existsSync(absWoff)) {
        throw new Error(`Missing fontsource file: ${relPath}`)
      }
      const sfnt = woffToSfnt(fs.readFileSync(absWoff))
      const ttfPath = path.join(tmpDir, `font-${idx}.ttf`)
      fs.writeFileSync(ttfPath, sfnt)
      return ttfPath
    })

    for (const card of CARDS) {
      const svg = buildSvg(card)
      const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: 1200 },
        font: {
          fontFiles,
          loadSystemFonts: false,
          sansSerifFamily: 'Space Grotesk',
          monospaceFamily: 'JetBrains Mono',
          defaultFontFamily: 'Space Grotesk',
        },
      })
      const rendered = resvg.render()
      if (rendered.width !== 1200 || rendered.height !== 630) {
        throw new Error(`Unexpected dimensions for ${card.slug}.png: ${rendered.width}x${rendered.height}`)
      }
      const png = rendered.asPng()
      const outPath = path.join(OUT_DIR, `${card.slug}.png`)
      fs.writeFileSync(outPath, png)
    }

    console.log(`Generated ${CARDS.length} OG PNG cards (1200x630) in public/og/`)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

main()
