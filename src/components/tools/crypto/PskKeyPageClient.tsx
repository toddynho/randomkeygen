import { useCallback, useEffect, useState } from 'react'
import {
  ALPHANUMERIC,
  SYMBOLS_SAFE,
  bytesToBase64,
  bytesToHex,
  generateString,
  getSecureRandom,
} from '@/lib/crypto'
import {
  GeneratorLayout,
  GeneratorControls,
  ControlField,
  OutputDisplay,
  BulkGenerator,
  SecurityNotice,
  TerminalCommand,
  CodeBlock,
  Toast,
  useToast,
  useRegenerateHotkey,
} from '@/components/preact'

type PskPreset = 'ipsec-256' | 'wireguard' | 'wpa-63' | 'ipsec-ppk-512' | 'custom'
type PskFormat = 'base64' | 'base64url' | 'hex' | 'ascii'

const PRESET_CONFIG: Record<
  Exclude<PskPreset, 'custom'>,
  { label: string; bytes: number; format: PskFormat; note: string }
> = {
  'ipsec-256': {
    label: 'IPsec / IKEv2 VPN (256-bit Base64)',
    bytes: 32,
    format: 'base64',
    note: '32 random bytes (256 bits) in Base64 — ideal for strongSwan, Cisco, Fortinet, pfSense, and AWS Site-to-Site VPN pre-shared keys.',
  },
  wireguard: {
    label: 'WireGuard PresharedKey (wg genpsk · 32 B)',
    bytes: 32,
    format: 'base64',
    note: 'Exact 44-character Base64 format matching `wg genpsk`. Mixes 256-bit post-quantum symmetric protection into WireGuard Noise_IKpsk2 handshakes.',
  },
  'wpa-63': {
    label: 'WPA2 / WPA3-PSK WiFi (63-char printable)',
    bytes: 63,
    format: 'ascii',
    note: 'Maximum-length 63-character printable WPA2/WPA3-PSK passphrase (~391 bits of entropy) without shell-breaking quotes.',
  },
  'ipsec-ppk-512': {
    label: 'Post-Quantum IPsec RFC 8784 PPK (512-bit Hex)',
    bytes: 64,
    format: 'hex',
    note: '64 random bytes (512 bits) in hex for RFC 8784 Post-Quantum Preshared Keys (PPKs) in IKEv2 tunnels.',
  },
}

const breadcrumbItems = [
  { name: 'Home', url: '/' },
  { name: 'Encryption Key Generators', url: '/encryption' },
  { name: 'Pre-Shared Key (PSK) Generator', url: '/psk-generator' },
]

function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export default function PskKeyPageClient() {
  const [preset, setPreset] = useState<PskPreset>('ipsec-256')
  const [byteLength, setByteLength] = useState<number>(32)
  const [format, setFormat] = useState<PskFormat>('base64')
  const [values, setValues] = useState<string[]>(() => Array.from({ length: 5 }, () => ''))
  const [toastMessage, flash] = useToast()

  const applyPreset = (next: PskPreset) => {
    setPreset(next)
    if (next !== 'custom') {
      setByteLength(PRESET_CONFIG[next].bytes)
      setFormat(PRESET_CONFIG[next].format)
    }
  }

  const generateOne = useCallback(() => {
    if (format === 'ascii') {
      const charset = ALPHANUMERIC + SYMBOLS_SAFE
      return generateString(byteLength, charset)
    }
    const raw = getSecureRandom(byteLength)
    if (format === 'hex') return bytesToHex(raw)
    if (format === 'base64url') return toBase64Url(raw)
    return bytesToBase64(raw)
  }, [byteLength, format])

  const generateAll = useCallback(() => {
    setValues(Array.from({ length: 5 }, () => generateOne()))
  }, [generateOne])

  const regenerateRow = useCallback(
    (index: number) => {
      setValues((current) => {
        const next = [...current]
        next[index] = generateOne()
        return next
      })
    },
    [generateOne]
  )

  useEffect(() => {
    generateAll()
  }, [generateAll])

  const handleGenerate = useCallback(() => {
    generateAll()
    flash('Generated new pre-shared keys')
  }, [generateAll, flash])

  useRegenerateHotkey(handleGenerate)

  const bits =
    format === 'ascii'
      ? Math.floor(byteLength * Math.log2((ALPHANUMERIC + SYMBOLS_SAFE).length))
      : byteLength * 8

  const poolLabel =
    format === 'ascii'
      ? `${byteLength} printable chars`
      : `${byteLength} random bytes (${format.toUpperCase()})`

  return (
    <GeneratorLayout
      title="Pre-Shared Key (PSK) Generator"
      description="Generate cryptographically random Pre-Shared Keys (PSKs) for IPsec/IKEv2 VPNs, WireGuard tunnels, WPA2/WPA3 networks, and RFC 8784 post-quantum VPN hardening—100% locally in your browser."
      breadcrumbItems={breadcrumbItems}
      storageCallout={
        <SecurityNotice type="info" title="Post-quantum defense-in-depth for VPNs">
          <p className="mb-2">
            Mixing a 256-bit or 512-bit symmetric <strong>Pre-Shared Key (PSK)</strong> into WireGuard (
            <code>PresharedKey</code>) or IKEv2/IPsec (RFC 8784 PPK) defends captured tunnel traffic against{' '}
            <strong>harvest-now, decrypt-later</strong> quantum attacks without breaking existing peers. All keys are
            generated locally via <code>crypto.getRandomValues()</code> and never leave your device.
          </p>
          <div className="flex flex-wrap gap-4">
            <a href="/wireguard-key" className="font-semibold text-[var(--accent-strong)] hover:underline">
              WireGuard full config builder →
            </a>
            <a href="/guides/post-quantum-cryptography" className="font-semibold text-[var(--accent-strong)] hover:underline">
              Post-quantum cryptography guide →
            </a>
          </div>
        </SecurityNotice>
      }
    >
      <GeneratorControls
        onGenerate={handleGenerate}
        generateLabel="Generate PSKs"
        readout={{ bits, poolSize: format === 'ascii' ? 74 : 256, poolLabel }}
      >
        <ControlField
          label="VPN / Network Preset"
          htmlFor="psk-preset"
          type="select"
          value={preset}
          onChange={(v) => applyPreset(v as PskPreset)}
          options={[
            { value: 'ipsec-256', label: PRESET_CONFIG['ipsec-256'].label },
            { value: 'wireguard', label: PRESET_CONFIG.wireguard.label },
            { value: 'wpa-63', label: PRESET_CONFIG['wpa-63'].label },
            { value: 'ipsec-ppk-512', label: PRESET_CONFIG['ipsec-ppk-512'].label },
            { value: 'custom', label: 'Custom length & encoding' },
          ]}
        />
        <ControlField
          label={format === 'ascii' ? 'Character Length' : 'Key Size (Bytes)'}
          htmlFor="psk-size"
          type="select"
          value={byteLength}
          onChange={(v) => {
            setPreset('custom')
            setByteLength(Number(v))
          }}
          options={
            format === 'ascii'
              ? [
                  { value: 24, label: '24 characters' },
                  { value: 32, label: '32 characters' },
                  { value: 48, label: '48 characters' },
                  { value: 63, label: '63 characters (WPA max)' },
                ]
              : [
                  { value: 16, label: '16 bytes (128-bit)' },
                  { value: 32, label: '32 bytes (256-bit · Recommended)' },
                  { value: 48, label: '48 bytes (384-bit)' },
                  { value: 64, label: '64 bytes (512-bit · RFC 8784)' },
                ]
          }
        />
        <ControlField
          label="Encoding"
          htmlFor="psk-format"
          type="select"
          value={format}
          onChange={(v) => {
            const nextFmt = v as PskFormat
            setPreset('custom')
            setFormat(nextFmt)
            if (nextFmt === 'ascii' && byteLength < 24) setByteLength(32)
            if (nextFmt !== 'ascii' && ![16, 32, 48, 64].includes(byteLength)) setByteLength(32)
          }}
          options={[
            { value: 'base64', label: 'Base64 (IPsec / WireGuard)' },
            { value: 'base64url', label: 'URL-Safe Base64 (no + / =)' },
            { value: 'hex', label: 'Hexadecimal (lowercase)' },
            { value: 'ascii', label: 'Printable ASCII (WPA2/WPA3)' },
          ]}
        />
        {preset !== 'custom' && (
          <p className="w-full text-13 leading-relaxed text-[var(--muted)]">{PRESET_CONFIG[preset].note}</p>
        )}
      </GeneratorControls>

      <OutputDisplay
        values={values}
        noun="pre-shared keys"
        getBits={() => bits}
        onRegenerate={regenerateRow}
        onRegenerateAll={handleGenerate}
      />

      <section className="mb-8">
        <BulkGenerator
          generateFn={generateOne}
          getBits={() => bits}
          label="pre-shared keys"
          defaultCount={10}
          maxCount={100}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Where Pre-Shared Keys Are Used</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            {
              title: 'IPsec / IKEv2 Site-to-Site VPNs',
              body: 'Authenticates two gateways (pfSense, strongSwan, Cisco ASA, AWS VPN, Fortinet, Ubiquiti) using a shared 256-bit secret stored in ipsec.secrets or swanctl.conf.',
            },
            {
              title: 'WireGuard PresharedKey (Noise_IKpsk2)',
              body: 'An optional 32-byte Base64 symmetric key added per [Peer] alongside X25519 public keys, providing post-quantum protection against recorded-traffic decryption.',
            },
            {
              title: 'WPA2 / WPA3-Personal WiFi',
              body: 'Wireless access points accept 8–63 printable ASCII characters (or a raw 64-character hex PSK) to derive per-station session keys.',
            },
            {
              title: 'TLS-PSK & IoT / Embedded Links',
              body: 'Lightweight devices and service meshes using TLS 1.3 PSK mode avoid certificate overhead by sharing high-entropy 256-bit symmetric keys.',
            },
          ].map((card) => (
            <div key={card.title} className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
              <h3 className="mb-1.5 text-15 font-semibold">{card.title}</h3>
              <p className="text-14 leading-[1.6] text-[var(--muted)]">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">CLI &amp; Config Examples</h2>
        <div className="mb-6 space-y-3">
          <TerminalCommand
            command="openssl rand -base64 32"
            description="Generate a 256-bit Base64 PSK for IPsec / IKEv2"
          />
          <TerminalCommand
            command="wg genpsk"
            description="Generate a 32-byte WireGuard PresharedKey locally"
          />
          <TerminalCommand
            command="openssl rand -hex 64"
            description="Generate a 512-bit hex RFC 8784 post-quantum IPsec PPK"
          />
        </div>
        <CodeBlock
          filename="swanctl.conf (strongSwan IKEv2)"
          code={`secrets {
  ike-branch-office {
    id-local = vpn-hq.example.com
    id-remote = vpn-branch.example.com
    secret = "0s<paste-your-256-bit-base64-psk-here>"
  }
  ppk-post-quantum {
    id = pq-branch-01
    secret = 0x<paste-your-512-bit-hex-ppk-here>
  }
}`}
        />
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold">Related VPN &amp; Key Generators</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <a href="/wireguard-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">WireGuard Key Generator →</h3>
            <p className="text-13 text-[var(--muted)]">X25519 key pairs, PresharedKey, and live wg0.conf builder.</p>
          </a>
          <a href="/wifi-password" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">WiFi Password Generator →</h3>
            <p className="text-13 text-[var(--muted)]">WPA2/WPA3 router passwords with scannable WiFi QR codes.</p>
          </a>
          <a href="/ml-kem-key" className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--accent)]">
            <h3 className="mb-1 text-15 font-semibold text-[var(--accent-strong)]">ML-KEM-1024 (FIPS 203) →</h3>
            <p className="text-13 text-[var(--muted)]">Post-quantum key encapsulation keys for CNSA 2.0 systems.</p>
          </a>
        </div>
      </section>

      <Toast message={toastMessage} />
    </GeneratorLayout>
  )
}
