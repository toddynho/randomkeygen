// Single source of truth for the category index pages (/passwords, /developer,
// /encryption), the header nav active-state matchers, and category breadcrumbs.
// Blurbs are condensed from each tool's existing page metadata — keep them in
// sync when a tool's positioning changes.

export interface DirectoryTool {
  href: string
  name: string
  blurb: string
  popular?: boolean
}

export interface DirectorySection {
  title: string
  subtitle?: string
  tools: DirectoryTool[]
}

export interface DirectoryCategory {
  slug: string
  href: string
  label: string
  title: string
  description: string
  sections: DirectorySection[]
}

export const TOOL_DIRECTORY: DirectoryCategory[] = [
  {
    slug: 'passwords',
    href: '/passwords',
    label: 'Passwords',
    title: 'Password Generators',
    description:
      'Strong random passwords, passphrases, PINs, and recovery codes — generated locally in your browser and never transmitted.',
    sections: [
      {
        title: 'Generators',
        subtitle: "Pick by how you'll use it — typed, remembered, shared or stored.",
        tools: [
          { href: '/password', name: 'Password Generator', blurb: 'Strong random passwords & passphrases', popular: true },
          { href: '/passphrase', name: 'Passphrase', blurb: 'Memorable multi-word passphrases' },
          { href: '/diceware-password-generator', name: 'Diceware Generator', blurb: 'Official EFF 7,776-word 5-dice passphrases', popular: true },
          { href: '/pronounceable-password', name: 'Pronounceable', blurb: 'Easy-to-say passwords' },
          { href: '/memorable-password', name: 'Memorable Password', blurb: 'Easy-to-remember patterns' },
          { href: '/master-password', name: 'Master Password', blurb: 'Keys for your password manager' },
          { href: '/bulk-password-generator', name: 'Bulk Generator', blurb: 'Many passwords + CSV export' },
          { href: '/wifi-password', name: 'WiFi Password', blurb: 'WPA2/WPA3 network passwords' },
          { href: '/gaming-password', name: 'Gaming Password', blurb: 'Xbox, PlayStation & Steam accounts' },
          { href: '/temporary-password', name: 'Temporary Password', blurb: 'One-time-use passwords' },
          { href: '/pin-generator', name: 'PIN Generator', blurb: '4–8 digit banking & device PINs' },
          { href: '/pin/4-digit', name: '4-Digit PIN Generator', blurb: 'Random 4-digit ATM & keypad PINs (weak-pattern filter)' },
          { href: '/pin/6-digit', name: '6-Digit PIN Generator', blurb: 'Random 6-digit iPhone/Android & app passcodes' },
          { href: '/username-generator', name: 'Username Generator', blurb: 'Platform-ready handles & burner aliases', popular: true },
          { href: '/username-ideas', name: 'Username Ideas', blurb: '95+ curated gaming, dev & aesthetic handles' },
        ],
      },
      {
        title: 'By length and character set',
        subtitle: 'When a site dictates the rules, start here.',
        tools: [
          { href: '/password/8-character', name: '8 Character', blurb: 'Legacy system compatible' },
          { href: '/password/12-character', name: '12 Character', blurb: 'Strong 12-char passwords (74 bits)' },
          { href: '/password/15-character', name: '15 Character', blurb: 'NIST & enterprise 15-char passwords (93 bits)', popular: true },
          { href: '/password/16-character', name: '16 Character', blurb: 'Extra-strong default length', popular: true },
          { href: '/password/20-character', name: '20 Character', blurb: 'Maximum-security length' },
          { href: '/password/24-character', name: '24 Character', blurb: 'High-entropy passwords' },
          { href: '/password/32-character', name: '32 Character', blurb: 'Highest-entropy passwords' },
          { href: '/password-generator/letters-only', name: 'Letters Only', blurb: 'Alphabetic passwords' },
          { href: '/password-generator/no-special-characters', name: 'No Symbols', blurb: 'Alphanumeric only' },
          { href: '/password-generator/no-ambiguous-characters', name: 'No Ambiguous Chars', blurb: 'Excludes 0/O/1/l/I look-alike characters' },
          { href: '/password-generator/numbers-only', name: 'Numbers Only', blurb: 'Numeric passwords & PINs' },
        ],
      },
      {
        title: 'Recovery & analysis',
        subtitle: 'Backup codes, recovery keys and tools to check what you already have.',
        tools: [
          { href: '/backup-codes', name: 'Backup Codes', blurb: '2FA recovery codes' },
          { href: '/recovery-key', name: 'Recovery Key', blurb: 'Account recovery keys' },
          { href: '/password-strength', name: 'Password Strength Tester', blurb: 'Pattern-aware entropy & KDF crack-time checker', popular: true },
          { href: '/password-entropy-calculator', name: 'Entropy Calculator', blurb: 'Analyze password entropy' },
          { href: '/password-crack-time-calculator', name: 'KDF Crack Time Calculator', blurb: 'Compare Argon2id, PBKDF2, bcrypt & 2SKD crack times', popular: true },
        ],
      },
    ],
  },
  {
    slug: 'developer',
    href: '/developer',
    label: 'Developer',
    title: 'Developer Generators',
    description:
      'API keys, JWT secrets, UUIDs, tokens, and framework keys for development and production — generated locally, never transmitted.',
    sections: [
      {
        title: 'Keys & tokens',
        subtitle: 'Credentials, signing secrets and tokens ready for your app or API.',
        tools: [
          { href: '/api-key', name: 'API Key Generator', blurb: 'Custom prefixes & lengths', popular: true },
          { href: '/jwt-secret', name: 'JWT Secret', blurb: 'HS256/RS256/ES256 signing keys', popular: true },
          { href: '/jwt-generator', name: 'JWT Token Generator', blurb: 'Encode, sign & verify HS256/RS256 JWTs' },
          { href: '/env-generator', name: '.env Secret Generator', blurb: 'Full stack .env secret bundles', popular: true },
          { href: '/webhook-secret', name: 'Webhook Secret', blurb: 'Stripe, GitHub & HMAC signing secrets' },
          { href: '/oauth-token', name: 'OAuth Token', blurb: 'Access & refresh tokens, client secrets' },
          { href: '/random-token', name: 'Random Token Generator', blurb: 'Auth, Bearer, CSRF & URL-safe verification tokens', popular: true },
          { href: '/ai-key-generator', name: 'AI Key Generator', blurb: 'OpenAI, Anthropic & custom formats' },
          { href: '/webauthn-credential', name: 'WebAuthn Credential', blurb: 'FIDO2 passkey test credentials' },
          { href: '/random-string', name: 'Random String', blurb: 'Secure custom strings' },
          { href: '/vapid-key', name: 'VAPID Key', blurb: 'Web Push key pairs' },
        ],
      },
      {
        title: 'Identifiers & 2FA',
        subtitle: 'Unique IDs, authenticator setup keys and safe test data.',
        tools: [
          { href: '/uuid', name: 'UUID Generator', blurb: 'Random UUID v4 & GUIDs', popular: true },
          { href: '/uuid-v7', name: 'UUID v7 Generator', blurb: 'Time-ordered RFC 9562 UUIDs', popular: true },
          { href: '/ulid', name: 'ULID Generator', blurb: 'Sortable 26-char Crockford IDs' },
          { href: '/nanoid', name: 'NanoID Generator', blurb: 'Compact URL-safe unique IDs' },
          { href: '/totp-secret', name: 'TOTP Secret', blurb: 'Base32 2FA setup keys' },
          { href: '/totp-authenticator', name: 'TOTP Authenticator', blurb: '2FA QR code & secret key' },
          { href: '/totp-generator', name: 'TOTP Code Generator', blurb: 'Calculate current 2FA codes' },
          { href: '/base32-encode', name: 'Base32 Encoder', blurb: 'Text to Base32 encoding' },
          { href: '/credit-card-generator', name: 'Test Credit Cards', blurb: 'Luhn-valid test card numbers' },
        ],
      },
      {
        title: 'Frameworks',
        subtitle: 'Drop-in application secrets formatted for popular stacks.',
        tools: [
          { href: '/nextauth-secret', name: 'Auth.js / NextAuth Secret', blurb: 'AUTH_SECRET & NEXTAUTH_SECRET' },
          { href: '/django-secret-key', name: 'Django SECRET_KEY', blurb: 'Production-ready Django keys' },
          { href: '/flask-secret-key', name: 'Flask Secret Key', blurb: 'Flask SECRET_KEY values' },
          { href: '/laravel-key', name: 'Laravel APP_KEY', blurb: 'Laravel encryption keys' },
          { href: '/wordpress-salts', name: 'WordPress Salts', blurb: 'Security keys & salts' },
        ],
      },
    ],
  },
  {
    slug: 'encryption',
    href: '/encryption',
    label: 'Encryption',
    title: 'Encryption Key Generators',
    description:
      'Post-quantum ML-KEM & ML-DSA keys, AES-256 keys, RSA key pairs, salts, secrets, and hashing tools — generated locally in your browser and never transmitted.',
    sections: [
      {
        title: 'Post-Quantum (CNSA 2.0)',
        subtitle: 'NIST FIPS 203, 204, 205 & IETF hybrid quantum-resistant key pairs with OpenSSL 3.5+ PEM export.',
        tools: [
          { href: '/ml-kem-key', name: 'ML-KEM Key (FIPS 203)', blurb: 'Post-quantum ML-KEM-512/768/1024 (Kyber) KEM pairs', popular: true },
          { href: '/ml-dsa-key', name: 'ML-DSA Signing Key (FIPS 204)', blurb: 'Post-quantum ML-DSA-44/65/87 (Dilithium) signing keys', popular: true },
          { href: '/slh-dsa-key', name: 'SLH-DSA Hash-Based Key (FIPS 205)', blurb: 'Stateless SPHINCS+ hash-only signing keys (zero lattice risk)', popular: true },
          { href: '/xwing-key', name: 'X-Wing Hybrid KEM', blurb: 'ML-KEM-768 + X25519 & ML-KEM-1024 + P-384 hybrid keys', popular: true },
        ],
      },
      {
        title: 'Keys',
        subtitle: 'Symmetric, asymmetric and HMAC secrets built with the Web Crypto API.',
        tools: [
          { href: '/encryption-key', name: 'Encryption Keys', blurb: 'AES keys & IVs', popular: true },
          { href: '/aes-key', name: 'AES Key', blurb: '128/192/256-bit keys' },
          { href: '/aes-256-key', name: 'AES-256 Key', blurb: '256-bit encryption keys', popular: true },
          { href: '/rsa-key', name: 'RSA Key Pairs', blurb: 'Public/private key pairs' },
          { href: '/ed25519-key', name: 'Ed25519 Key Pairs', blurb: 'PEM, EdDSA JWK, OpenSSH & raw 32-byte keys' },
          { href: '/psk-generator', name: 'Pre-Shared Key (PSK)', blurb: 'IPsec, WireGuard & VPN pre-shared keys', popular: true },
          { href: '/hmac-key', name: 'HMAC Key', blurb: 'SHA-256/384/512 secrets' },
          { href: '/secret-key', name: 'Secret Key', blurb: 'General-purpose secrets' },
          { href: '/random-hex', name: 'Random Hex Generator', blurb: '8–128 char cryptographic hex strings & keys', popular: true },
          { href: '/openssl-rand-hex', name: 'OpenSSL rand -hex 32', blurb: 'Random 16/32/64-byte hex strings + CLI' },
          { href: '/openssl-rand-base64', name: 'Base64 Key (openssl rand -base64)', blurb: '16/32/48/64-byte Base64 & Base64URL keys', popular: true },
          { href: '/salt', name: 'Salt Generator', blurb: 'Cryptographic salts for hashing' },
        ],
      },
      {
        title: 'SSH, VPN & PGP',
        subtitle: 'Key pairs and CLI commands for servers, tunnels and signed messages.',
        tools: [
          { href: '/ssh-key', name: 'SSH Keys', blurb: 'Ed25519 & RSA ssh-keygen guide' },
          { href: '/pgp-key', name: 'PGP/GPG Keys', blurb: 'OpenPGP key pairs' },
          { href: '/wireguard-key', name: 'WireGuard Keys', blurb: 'VPN key commands' },
        ],
      },
      {
        title: 'Hashing',
        subtitle: 'Digests and salted password hashes computed locally in your browser.',
        tools: [
          { href: '/hash-generator', name: 'Hash Generator', blurb: 'SHA-256, SHA-512 & more', popular: true },
          { href: '/sha256-generator', name: 'SHA-256 Generator', blurb: 'SHA-256 hashes' },
          { href: '/md5-hash', name: 'MD5 Hash', blurb: 'Text & file MD5 (legacy)' },
          { href: '/bcrypt-generator', name: 'Bcrypt Generator', blurb: 'Password hashing with salt' },
        ],
      },
    ],
  },
]

export function getCategory(slug: string): DirectoryCategory | undefined {
  return TOOL_DIRECTORY.find((category) => category.slug === slug)
}

/** All tool hrefs in a category — used for header nav active states. */
export function categoryHrefs(slug: string): string[] {
  const category = getCategory(slug)
  if (!category) return []
  return [category.href, ...category.sections.flatMap((section) => section.tools.map((tool) => tool.href))]
}
