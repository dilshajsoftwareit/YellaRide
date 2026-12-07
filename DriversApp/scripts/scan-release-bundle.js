/**
 * Builds the production Android JS bundle with demo mode disabled and fails if any
 * secrets, demo identifiers, or test/mock artifacts leak into the release output.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-release-scan');

const RULES = [
  {
    name: 'Provider secret / token env key',
    regex: /EXPO_PUBLIC_[A-Z0-9_]*(SECRET|TOKEN|PRIVATE|API_KEY|PASSWORD|CREDENTIAL|WEBHOOK)/g,
  },
  {
    name: 'Hard-coded provider token / bearer secret literal',
    regex: /\b(sk_live_|rk_live_|xoxb-|AIza[0-9A-Za-z_-]{20,})\b/g,
  },
  {
    name: 'Demo VPA handle (ramesh.driver)',
    regex: /ramesh\.driver/gi,
  },
  {
    name: 'Demo strings (Simulate / Mock label)',
    regex: /\b(Simulate\s+[A-Za-z]+|Demo:\s*[A-Za-z]+|Masked VoIP Demo Call)\b/g,
  },
  {
    name: 'Internal screen code prefix (W1-..W15-)',
    regex: /\bW([1-9]|1[0-5])-[A-Za-z]/g,
  },
  {
    name: 'Hard-coded demo OTP/PIN bundle marker',
    regex: /\b(DEMO_OTP|DEMO_AADHAAR_OTP|DEMO_RIDE_OTP|MOCK_AADHAAR_OTP)\b/g,
  },
  {
    name: 'Demo seeded wallet/driver identifier',
    regex: /\b(STATIC_WALLET_SEEDS|demoDriverBase)\b/g,
  },
];

function collectBundleFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectBundleFiles(full, out);
    } else if (/\.(js|hbc|json)$/i.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function main() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });

  console.log('Exporting release Android JS bundle (EXPO_PUBLIC_DEMO_MODE=false)...');
  execSync(
    `npx expo export --platform android --output-dir "${OUT_DIR}" --no-bytecode`,
    {
      cwd: ROOT,
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        EXPO_PUBLIC_DEMO_MODE: 'false',
        EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL || 'https://api.yellaride.invalid',
        EXPO_PUBLIC_KYC_PROVIDER: process.env.EXPO_PUBLIC_KYC_PROVIDER || 'digilocker',
      },
    },
  );

  const files = collectBundleFiles(OUT_DIR).filter((f) => f.endsWith('.js'));
  if (files.length === 0) {
    console.error('ERROR: No JS bundle files emitted to', OUT_DIR);
    process.exit(1);
  }

  const findings = [];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    for (const rule of RULES) {
      rule.regex.lastIndex = 0;
      const match = rule.regex.exec(content);
      if (match) {
        const idx = Math.max(0, match.index - 40);
        const snippet = content.slice(idx, match.index + match[0].length + 40).replace(/\s+/g, ' ');
        findings.push({
          file: path.relative(ROOT, file),
          rule: rule.name,
          match: match[0],
          snippet,
        });
      }
    }
  }

  fs.rmSync(OUT_DIR, { recursive: true, force: true });

  if (findings.length > 0) {
    console.error(`\nRELEASE BUNDLE SCAN FAILED (${findings.length} violation(s)):`);
    for (const f of findings) {
      console.error(` - [${f.rule}] in ${f.file}: matched "${f.match}" -> ...${f.snippet}...`);
    }
    process.exit(1);
  }

  console.log(`\nRELEASE BUNDLE SCAN PASSED (${files.length} JS bundle file(s) scanned cleanly).`);
}

main();
