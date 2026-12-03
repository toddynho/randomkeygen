// Single source of truth for guide chrome + the /guides index.
// `title` is the display/breadcrumb title, `deck` the card one-liner
// (condensed from each guide's page metadata description).

export interface GuideMeta {
  title: string
  readTime: string
  category: string
  deck: string
}

export const GUIDE_META: Record<string, GuideMeta> = {
  '1password-vs-bitwarden': {
    title: '1Password vs Bitwarden (2026 Technical Comparison)',
    readTime: '14 min read',
    category: 'Passwords',
    deck: 'Secret Key + 2SKD vs Argon2id, open-source self-hosting, CLI & SSH agents, passkeys, and real pricing compared.',
  },
  '1password-vs-dashlane': {
    title: '1Password vs Dashlane',
    readTime: '11 min read',
    category: 'Passwords',
    deck: 'Secret Key + 2SKD vs Argon2d, native apps vs browser-first UX, developer ergonomics, and vault portability.',
  },
  '1password-vs-proton-pass': {
    title: '1Password vs Proton Pass',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'Developer tooling, SSH agent, and Secret Key architecture vs Proton email aliases and privacy ecosystem.',
  },
  'api-key-best-practices': {
    title: 'API Key Security Best Practices',
    readTime: '10 min read',
    category: 'Developer security',
    deck: 'Generate, store, rotate, and manage API keys securely.',
  },
  'apple-passwords-vs-1password': {
    title: 'Apple Passwords vs 1Password',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'Can Apple Passwords replace 1Password? Encryption, Windows/Android sync, TOTP, passkeys, and recovery compared.',
  },
  'bitwarden-vs-keepassxc': {
    title: 'Bitwarden vs KeePassXC',
    readTime: '13 min read',
    category: 'Passwords',
    deck: 'Cloud zero-knowledge sync vs local-first .kdbx vaults, YubiKey challenge-response, and DIY sync trade-offs.',
  },
  'choosing-a-password-manager': {
    title: 'How to Choose a Password Manager',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'An evidence-based checklist comparing 1Password, Bitwarden, Proton Pass, Apple Passwords, and KeePassXC.',
  },
  'cnsa-2-migration-guide': {
    title: 'CNSA 2.0 Migration Guide (Algorithms, Deadlines & Checklist)',
    readTime: '15 min read',
    category: 'Encryption',
    deck: 'Exact CNSA 2.0 algorithms & OIDs (ML-KEM-1024, ML-DSA-87, AES-256), 2027–2035 deadlines, NSA PP-26-4956 checklist, and OpenSSL 3.5+ commands.',
  },
  'common-jwt-mistakes': {
    title: 'Common JWT Implementation Mistakes',
    readTime: '14 min read',
    category: 'Developer security',
    deck: 'The most common JWT mistakes developers make — and how to fix them.',
  },
  'encryption-explained': {
    title: 'Encryption Explained',
    readTime: '11 min read',
    category: 'Encryption',
    deck: 'Symmetric vs asymmetric, AES key sizes, and choosing the right encryption.',
  },
  'hash-generator-complete-guide': {
    title: 'The Complete Guide to Hash Generators',
    readTime: '15 min read',
    category: 'Encryption',
    deck: 'When to use MD5, SHA-256, SHA-512, and bcrypt for passwords and integrity.',
  },
  'how-password-managers-work': {
    title: 'How Password Managers Work',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'Zero-knowledge encryption, master passwords, and how vault keys are derived.',
  },
  'how-randomkeygen-works': {
    title: 'How RandomKeygen Works',
    readTime: '8 min read',
    category: 'Security & privacy',
    deck: 'How the Web Crypto API generates values locally — and how to verify it yourself.',
  },
  'jwt-microservices': {
    title: 'JWT Authentication in Microservices',
    readTime: '18 min read',
    category: 'Developer security',
    deck: 'Token propagation, validation strategies, and key management across services.',
  },
  'jwt-playground-tutorial': {
    title: 'JWT Playground Tutorial',
    readTime: '12 min read',
    category: 'Developer security',
    deck: 'Hands-on JWT: structure, creating tokens, and verifying signatures.',
  },
  'jwt-security-checklist': {
    title: 'JWT Security Checklist',
    readTime: '10 min read',
    category: 'Developer security',
    deck: 'Essential best practices and configurations for secure JWT implementations.',
  },
  'jwt-security': {
    title: 'JWT Security Best Practices',
    readTime: '12 min read',
    category: 'Developer security',
    deck: 'Algorithms, secret keys, common attacks, and safe storage for JWTs.',
  },
  'jwt-token-generator-guide': {
    title: 'JWT Token Generator Guide',
    readTime: '14 min read',
    category: 'Developer security',
    deck: 'JWT structure, algorithms, and pitfalls with practical examples.',
  },
  'jwt-token-validation': {
    title: 'JWT Token Validation',
    readTime: '16 min read',
    category: 'Developer security',
    deck: 'Signature verification, claims validation, and preventing common vulnerabilities.',
  },
  'jwt-vs-jwe': {
    title: 'JWT vs JWE',
    readTime: '11 min read',
    category: 'Developer security',
    deck: 'Signing vs encryption: when to use each and how they differ.',
  },
  'keygen-comparison-guide': {
    title: 'RandomKeygen Comparison Guide',
    readTime: '10 min read',
    category: 'Security & privacy',
    deck: 'Online vs offline key generators — security trade-offs and which fits your needs.',
  },
  'ml-kem-vs-ml-dsa-vs-slh-dsa': {
    title: 'ML-KEM vs. ML-DSA vs. SLH-DSA vs. X-Wing (PQC Comparison)',
    readTime: '13 min read',
    category: 'Encryption',
    deck: 'Side-by-side comparison of FIPS 203, 204, 205, and hybrid X-Wing: key & signature byte sizes, lattice vs. hash-only math, and wire budgets.',
  },
  'migrate-chrome-passwords-safely': {
    title: 'How to Migrate Chrome Passwords Safely',
    readTime: '11 min read',
    category: 'Passwords',
    deck: 'Step-by-step runbook to export browser passwords, import to a manager, scrub plaintext CSVs, and rotate logins.',
  },
  'nist-password-guidelines': {
    title: 'NIST SP 800-63B Password Guidelines',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'Modern NIST Rev. 4 password rules: length over complexity, no forced rotation, breach screening, and developer specs.',
  },
  'oauth-security': {
    title: 'OAuth Security Best Practices',
    readTime: '16 min read',
    category: 'Developer security',
    deck: 'Common OAuth vulnerabilities, secure flows, and token storage strategies.',
  },
  'passkeys-vs-passwords': {
    title: 'Passkeys vs Passwords (Technical Guide)',
    readTime: '13 min read',
    category: 'Passwords',
    deck: 'How FIDO2/WebAuthn works, synced vs hardware passkeys, credential portability, and why recovery still matters.',
  },
  'password-manager-cryptography': {
    title: 'Password Manager Cryptography Explained',
    readTime: '16 min read',
    category: 'Passwords',
    deck: 'Argon2id vs PBKDF2, 2SKD Secret Keys, AES-GCM vs XChaCha20, SRP auth, key hierarchies, and metadata leakage.',
  },
  'password-manager-emergency-kit': {
    title: 'Password Manager Emergency Kit & Recovery Guide',
    readTime: '11 min read',
    category: 'Passwords',
    deck: 'Avoid permanent zero-knowledge vault lockout with a printable emergency kit, 2FA seed backups, and legacy access.',
  },
  'password-manager-vs-browser': {
    title: 'Password Manager vs Browser Storage',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'Browser password storage vs dedicated managers, compared by security and features.',
  },
  'password-security-best-practices': {
    title: 'Password Security Best Practices',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'Length, complexity, 2FA, and the mistakes that put accounts at risk.',
  },
  'post-quantum-cryptography': {
    title: 'Post-Quantum Cryptography for Developers (2026 Guide)',
    readTime: '14 min read',
    category: 'Encryption',
    deck: 'What is actually at risk vs. already safe after the Dec 2026 NSA advisory — ML-KEM, ML-DSA, HNDL, and stack-by-stack migration priorities.',
  },
  'proton-pass-vs-bitwarden': {
    title: 'Proton Pass vs Bitwarden',
    readTime: '12 min read',
    category: 'Passwords',
    deck: 'Encrypted metadata, native Hide-My-Email aliases, open-source audits, Argon2id, and free tier limits compared.',
  },
  'router-password-setup': {
    title: 'Router Password Setup Guide',
    readTime: '10 min read',
    category: 'Passwords',
    deck: 'Step-by-step WiFi password setup for Netgear, Linksys, TP-Link, ASUS, and more.',
  },
  'ssh-setup': {
    title: 'SSH Key Setup Guide',
    readTime: '14 min read',
    category: 'Developer security',
    deck: 'Generate, configure, and troubleshoot SSH keys for GitHub, GitLab, and servers.',
  },
  'uuid-version-comparison': {
    title: 'UUID Version Comparison',
    readTime: '10 min read',
    category: 'Developer security',
    deck: 'v1 vs v4 vs v5 — differences, use cases, and security implications.',
  },
  'uuid-vs-sequential': {
    title: 'UUID vs Sequential IDs',
    readTime: '10 min read',
    category: 'Developer security',
    deck: 'Performance, security, and scalability trade-offs between ID strategies.',
  },
}

/** Index-page ordering: reading-path order within each category. */
export const GUIDE_ORDER: string[] = [
  'how-randomkeygen-works',
  'password-security-best-practices',
  'choosing-a-password-manager',
  'how-password-managers-work',
  'password-manager-vs-browser',
  'password-manager-cryptography',
  '1password-vs-bitwarden',
  'apple-passwords-vs-1password',
  'bitwarden-vs-keepassxc',
  'proton-pass-vs-bitwarden',
  '1password-vs-proton-pass',
  '1password-vs-dashlane',
  'passkeys-vs-passwords',
  'nist-password-guidelines',
  'migrate-chrome-passwords-safely',
  'password-manager-emergency-kit',
  'router-password-setup',
  'api-key-best-practices',
  'jwt-security',
  'jwt-security-checklist',
  'common-jwt-mistakes',
  'jwt-token-generator-guide',
  'jwt-token-validation',
  'jwt-vs-jwe',
  'jwt-microservices',
  'jwt-playground-tutorial',
  'oauth-security',
  'ssh-setup',
  'uuid-version-comparison',
  'uuid-vs-sequential',
  'post-quantum-cryptography',
  'cnsa-2-migration-guide',
  'ml-kem-vs-ml-dsa-vs-slh-dsa',
  'encryption-explained',
  'hash-generator-complete-guide',
  'keygen-comparison-guide',
]
