// Clean SVG visual previews for Driver KYC Identity Docs & Vehicle Photos
// Renders Aadhaar Card, Driving Licence, PAN, RC, Insurance, PUC, and Bike/Auto/Cab photos
// with the driver's actual vehicle color, model, manufacture year, and license plate.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toDataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function createVehiclePhotoSvg(driver, angle = 'Front View') {
  const type = driver.vehicle || 'Bike';
  const model = driver.model || driver.vehicleModel || type;
  const plate = driver.plateNumber || driver.vehicleNumber || 'AP31 AB 1234';
  const colorName = driver.vehicleColor || 'Pearl White';
  const colorHex = driver.vehicleColorHex || '#2563eb';
  const year = driver.manufactureYear || 2023;
  const isCommercial = type === 'Auto' || type === 'Cab';
  const plateBg = isCommercial ? '#facc15' : '#f8fafc';
  const plateBorder = isCommercial ? '#ca8a04' : '#334155';
  const pillW = Math.max(152, Math.min(220, 44 + colorName.length * 8.2));
  const pillX = 732 - pillW;

  let silhouette;
  if (angle === 'Back View') {
    if (type === 'Bike') {
      silhouette = `
        <ellipse cx="380" cy="368" rx="140" ry="14" fill="#cbd5e1" opacity="0.65"/>
        <!-- Rear Tyre & Swingarm -->
        <rect x="348" y="250" width="64" height="114" rx="28" fill="#1e293b" stroke="#0f172a" stroke-width="6"/>
        <rect x="364" y="264" width="32" height="86" rx="14" fill="#334155"/>
        <!-- Exhaust Pipe -->
        <rect x="424" y="278" width="22" height="58" rx="10" fill="#475569" stroke="#0f172a" stroke-width="3"/>
        <!-- Handlebars & Mirrors (Rear Perspective) -->
        <path d="M276 156 L484 156" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>
        <ellipse cx="288" cy="134" rx="22" ry="12" fill="#334155" stroke="#0f172a" stroke-width="3"/>
        <ellipse cx="472" cy="134" rx="22" ry="12" fill="#334155" stroke="#0f172a" stroke-width="3"/>
        <!-- Rear Seat, Grab Rail & Colored Tail Cowl -->
        <path d="M312 174 Q380 156 448 174 L438 228 L322 228 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="3.5"/>
        <rect x="336" y="164" width="88" height="22" rx="10" fill="#0f172a"/>
        <!-- Tail Lamp & Turn Indicators -->
        <rect x="346" y="196" width="68" height="24" rx="8" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/>
        <circle cx="320" cy="216" r="9" fill="#fb923c" stroke="#9a3412" stroke-width="2"/>
        <circle cx="440" cy="216" r="9" fill="#fb923c" stroke="#9a3412" stroke-width="2"/>
        <!-- Rear Fender & Prominent Rear HSRP Number Plate -->
        <rect x="282" y="242" width="196" height="56" rx="9" fill="${plateBg}" stroke="${plateBorder}" stroke-width="4"/>
        <rect x="286" y="246" width="26" height="48" rx="5" fill="#1d4ed8"/>
        <text x="299" y="276" text-anchor="middle" font-family="Arial" font-size="9" font-weight="bold" fill="#fff">IND</text>
        <text x="394" y="278" text-anchor="middle" font-family="monospace, Arial" font-size="20" font-weight="bold" letter-spacing="1" fill="#0f172a">${esc(plate)}</text>
        <text x="380" y="400" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#475569">Rear View with HSRP Number Plate</text>
      `;
    } else if (type === 'Auto') {
      silhouette = `
        <ellipse cx="380" cy="364" rx="190" ry="15" fill="#cbd5e1" opacity="0.65"/>
        <!-- Two Rear Wheels -->
        <rect x="242" y="286" width="44" height="74" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <rect x="474" y="286" width="44" height="74" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <!-- Black Auto Canopy Back -->
        <path d="M256 218 L272 130 Q380 108 488 130 L504 218 Z" fill="#18212f" stroke="#0f172a" stroke-width="4"/>
        <rect x="304" y="148" width="152" height="48" rx="10" fill="#bae6fd" stroke="#0f172a" stroke-width="3"/>
        <!-- Colored Rear Engine Hood & Bumper -->
        <rect x="236" y="218" width="288" height="108" rx="16" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4"/>
        <line x1="238" y1="244" x2="522" y2="244" stroke="#0f172a" stroke-width="3.5" opacity="0.8"/>
        <!-- Tail Lamps -->
        <rect x="252" y="258" width="26" height="44" rx="6" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/>
        <rect x="482" y="258" width="26" height="44" rx="6" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/>
        <!-- Mounted Commercial Rear Number Plate -->
        <rect x="292" y="254" width="176" height="54" rx="8" fill="${plateBg}" stroke="${plateBorder}" stroke-width="3.5"/>
        <rect x="296" y="258" width="24" height="46" rx="4" fill="#1d4ed8"/>
        <text x="308" y="286" text-anchor="middle" font-family="Arial" font-size="8.5" font-weight="bold" fill="#fff">IND</text>
        <text x="392" y="288" text-anchor="middle" font-family="monospace, Arial" font-size="18" font-weight="bold" letter-spacing="0.8" fill="#0f172a">${esc(plate)}</text>
        <text x="380" y="396" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#475569">Rear View with Commercial Number Plate</text>
      `;
    } else {
      silhouette = `
        <ellipse cx="380" cy="364" rx="225" ry="15" fill="#cbd5e1" opacity="0.65"/>
        <!-- Rear Tyres -->
        <rect x="208" y="290" width="50" height="72" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <rect x="502" y="290" width="50" height="72" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <!-- Cabin Roof & Rear Windshield -->
        <path d="M238 214 L276 142 Q380 128 484 142 L522 214 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4"/>
        <path d="M266 206 L292 156 Q380 146 468 156 L494 206 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="3"/>
        <!-- Boot Lid & Rear Bumper -->
        <rect x="196" y="212" width="368" height="112" rx="20" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4"/>
        <line x1="202" y1="292" x2="558" y2="292" stroke="#0f172a" stroke-width="2.5" opacity="0.5"/>
        <!-- Tail Lights -->
        <rect x="210" y="226" width="66" height="30" rx="8" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/>
        <rect x="484" y="226" width="66" height="30" rx="8" fill="#ef4444" stroke="#991b1b" stroke-width="2.5"/>
        <!-- Mounted Rear HSRP Commercial Plate -->
        <rect x="292" y="236" width="176" height="52" rx="8" fill="${plateBg}" stroke="${plateBorder}" stroke-width="3.5"/>
        <rect x="296" y="240" width="24" height="44" rx="4" fill="#1d4ed8"/>
        <text x="308" y="267" text-anchor="middle" font-family="Arial" font-size="8.5" font-weight="bold" fill="#fff">IND</text>
        <text x="392" y="269" text-anchor="middle" font-family="monospace, Arial" font-size="18" font-weight="bold" letter-spacing="0.8" fill="#0f172a">${esc(plate)}</text>
        <text x="380" y="396" text-anchor="middle" font-family="Arial" font-size="14" font-weight="bold" fill="#475569">Rear View with Commercial Number Plate</text>
      `;
    }
  } else if (angle === 'Front View') {
    if (type === 'Bike') {
      silhouette = `
        <ellipse cx="380" cy="368" rx="140" ry="14" fill="#cbd5e1" opacity="0.65"/>
        <!-- Front Tyre & Telescopic Forks -->
        <rect x="352" y="246" width="56" height="118" rx="26" fill="#1e293b" stroke="#0f172a" stroke-width="6"/>
        <line x1="336" y1="186" x2="348" y2="302" stroke="#64748b" stroke-width="9" stroke-linecap="round"/>
        <line x1="424" y1="186" x2="412" y2="302" stroke="#64748b" stroke-width="9" stroke-linecap="round"/>
        <!-- Handlebars & Mirrors -->
        <path d="M268 156 L492 156" stroke="#0f172a" stroke-width="9" stroke-linecap="round"/>
        <ellipse cx="284" cy="132" rx="22" ry="12" fill="#334155" stroke="#0f172a" stroke-width="3"/>
        <ellipse cx="476" cy="132" rx="22" ry="12" fill="#334155" stroke="#0f172a" stroke-width="3"/>
        <!-- Front Fairing & Mudguard -->
        <path d="M322 152 L438 152 L426 240 L334 240 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M340 248 Q380 232 420 248 L416 266 Q380 254 344 266 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="2.5"/>
        <!-- Headlight & Indicators -->
        <ellipse cx="380" cy="196" rx="34" ry="22" fill="#fef08a" stroke="#f59e0b" stroke-width="3.5"/>
        <circle cx="322" cy="196" r="9" fill="#fb923c" stroke="#9a3412" stroke-width="2"/>
        <circle cx="438" cy="196" r="9" fill="#fb923c" stroke="#9a3412" stroke-width="2"/>
        <!-- Front Plate -->
        <rect x="318" y="346" width="124" height="30" rx="6" fill="${plateBg}" stroke="${plateBorder}" stroke-width="2.5"/>
        <text x="380" y="366" text-anchor="middle" font-family="monospace, Arial" font-size="13" font-weight="bold" fill="#0f172a">${esc(plate)}</text>
      `;
    } else if (type === 'Auto') {
      silhouette = `
        <ellipse cx="380" cy="364" rx="185" ry="15" fill="#cbd5e1" opacity="0.65"/>
        <!-- Rear Side Wheels & Single Center Front Wheel -->
        <rect x="242" y="292" width="38" height="66" rx="12" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
        <rect x="480" y="292" width="38" height="66" rx="12" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
        <rect x="356" y="294" width="48" height="72" rx="18" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <!-- Canopy & Wide Windshield -->
        <path d="M254 220 L274 128 Q380 106 486 128 L506 220 Z" fill="#18212f" stroke="#0f172a" stroke-width="4"/>
        <path d="M278 210 L294 144 Q380 130 466 144 L482 210 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="3"/>
        <line x1="380" y1="210" x2="414" y2="164" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
        <!-- Colored Front Cowl & Twin Headlights -->
        <rect x="242" y="218" width="276" height="94" rx="18" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4"/>
        <circle cx="286" cy="264" r="20" fill="#fef08a" stroke="#f59e0b" stroke-width="3.5"/>
        <circle cx="474" cy="264" r="20" fill="#fef08a" stroke="#f59e0b" stroke-width="3.5"/>
        <rect x="322" y="248" width="116" height="32" rx="6" fill="${plateBg}" stroke="${plateBorder}" stroke-width="2.5"/>
        <text x="380" y="269" text-anchor="middle" font-family="monospace, Arial" font-size="13" font-weight="bold" fill="#0f172a">${esc(plate)}</text>
      `;
    } else {
      silhouette = `
        <ellipse cx="380" cy="364" rx="225" ry="15" fill="#cbd5e1" opacity="0.65"/>
        <!-- Front Tyres -->
        <rect x="208" y="290" width="50" height="72" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <rect x="502" y="290" width="50" height="72" rx="14" fill="#1e293b" stroke="#0f172a" stroke-width="5"/>
        <!-- Roof & Front Windshield -->
        <path d="M236 212 L274 140 Q380 126 486 140 L524 212 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4"/>
        <path d="M262 206 L290 154 Q380 144 470 154 L498 206 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="3"/>
        <!-- Hood, Grille & Headlights -->
        <rect x="196" y="210" width="368" height="114" rx="22" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4"/>
        <rect x="310" y="238" width="140" height="30" rx="8" fill="#0f172a"/>
        <path d="M214 234 L284 242 L280 264 L214 260 Z" fill="#fef08a" stroke="#f59e0b" stroke-width="2.5"/>
        <path d="M546 234 L476 242 L480 264 L546 260 Z" fill="#fef08a" stroke="#f59e0b" stroke-width="2.5"/>
        <!-- Front Plate -->
        <rect x="316" y="280" width="128" height="30" rx="6" fill="${plateBg}" stroke="${plateBorder}" stroke-width="2.5"/>
        <text x="380" y="300" text-anchor="middle" font-family="monospace, Arial" font-size="13" font-weight="bold" fill="#0f172a">${esc(plate)}</text>
      `;
    }
  } else if (type === 'Bike') {
    silhouette = `
      <ellipse cx="380" cy="342" rx="220" ry="16" fill="#cbd5e1" opacity="0.65"/>
      <!-- Rear & Front Tyres -->
      <circle cx="235" cy="290" r="54" fill="#1e293b" stroke="#0f172a" stroke-width="10"/>
      <circle cx="235" cy="290" r="28" fill="#475569"/>
      <circle cx="235" cy="290" r="12" fill="#cbd5e1"/>
      <circle cx="520" cy="290" r="54" fill="#1e293b" stroke="#0f172a" stroke-width="10"/>
      <circle cx="520" cy="290" r="28" fill="#475569"/>
      <circle cx="520" cy="290" r="12" fill="#cbd5e1"/>
      <!-- Exhaust & Engine Block -->
      <path d="M235 294 L350 286 L360 272 L255 278 Z" fill="#64748b" stroke="#334155" stroke-width="2"/>
      <rect x="332" y="246" width="78" height="44" rx="10" fill="#334155"/>
      <!-- Frame & Suspension -->
      <path d="M446 164 L520 290" stroke="#475569" stroke-width="10" stroke-linecap="round"/>
      <path d="M475 232 Q518 220 554 246" fill="none" stroke="${esc(colorHex)}" stroke-width="10" stroke-linecap="round"/>
      <!-- Fuel Tank & Side Fairing -->
      <path d="M342 204 Q405 168 468 202 L456 242 L344 242 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="3"/>
      <!-- Rider Seat & Tail -->
      <path d="M214 218 Q280 206 348 214 L342 240 L226 244 Z" fill="#0f172a"/>
      <path d="M196 226 L236 220 L254 246 L208 248 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="2.5"/>
      <!-- Handlebar, Mirror & Headlight -->
      <path d="M432 162 L462 156 L474 168" fill="none" stroke="#0f172a" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="484" cy="198" rx="18" ry="15" fill="#fef08a" stroke="#f59e0b" stroke-width="3"/>
      <path d="M466 184 L490 176 L496 206 L466 212 Z" fill="${esc(colorHex)}" opacity="0.9"/>
      <rect x="312" y="348" width="136" height="32" rx="6" fill="${plateBg}" stroke="${plateBorder}" stroke-width="2.5"/>
      <text x="380" y="369" text-anchor="middle" font-family="monospace, Arial" font-size="14" font-weight="bold" fill="#0f172a">${esc(plate)}</text>
    `;
  } else if (type === 'Auto') {
    silhouette = `
      <ellipse cx="380" cy="344" rx="215" ry="16" fill="#cbd5e1" opacity="0.65"/>
      <!-- Authentic Indian 3-Wheeler Auto Rickshaw Canopy (Black Top) -->
      <path d="M218 225 L234 152 Q245 126 286 126 L442 126 Q476 126 492 158 L516 218 L218 218 Z" fill="#18212f" stroke="#0f172a" stroke-width="4"/>
      <!-- Front Slanted Windshield Frame -->
      <path d="M448 134 L484 156 L508 216 L448 216 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="3"/>
      <!-- Open Passenger Cabin & Side Bar -->
      <rect x="256" y="146" width="104" height="72" rx="10" fill="#e0f2fe" stroke="#0f172a" stroke-width="3"/>
      <path d="M262 218 L262 192 Q262 184 274 184 L318 184 L318 218 Z" fill="#334155"/>
      <!-- Driver Cabin Cutout -->
      <rect x="372" y="146" width="66" height="72" rx="8" fill="#dbeafe" stroke="#0f172a" stroke-width="3"/>
      <!-- Lower Colored Auto Body (Yellow / Green / Blue) -->
      <path d="M214 218 L518 218 L546 254 L548 296 L210 296 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
      <!-- Accent Trim Line -->
      <line x1="216" y1="242" x2="536" y2="242" stroke="#0f172a" stroke-width="4" opacity="0.8"/>
      <!-- Front Nose Fender & Headlight -->
      <path d="M518 218 Q554 232 558 274 L546 296 L512 296 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="3.5"/>
      <circle cx="552" cy="252" r="12" fill="#fef08a" stroke="#f59e0b" stroke-width="3"/>
      <!-- Rear & Single Front Wheel (3-Wheeler Stance) -->
      <circle cx="272" cy="300" r="37" fill="#1e293b" stroke="#0f172a" stroke-width="8"/>
      <circle cx="272" cy="300" r="16" fill="#94a3b8"/>
      <circle cx="508" cy="302" r="35" fill="#1e293b" stroke="#0f172a" stroke-width="8"/>
      <circle cx="508" cy="302" r="15" fill="#94a3b8"/>
      <!-- Front Mudguard -->
      <path d="M472 288 Q508 256 544 286" fill="none" stroke="#0f172a" stroke-width="7" stroke-linecap="round"/>
      <!-- Commercial Yellow Plate -->
      <rect x="312" y="348" width="136" height="32" rx="6" fill="${plateBg}" stroke="${plateBorder}" stroke-width="2.5"/>
      <text x="380" y="369" text-anchor="middle" font-family="monospace, Arial" font-size="14" font-weight="bold" fill="#0f172a">${esc(plate)}</text>
    `;
  } else {
    silhouette = `
      <ellipse cx="380" cy="342" rx="250" ry="16" fill="#cbd5e1" opacity="0.65"/>
      <!-- Modern Sedan Body -->
      <path d="M148 286 L160 240 L205 224 L272 166 Q292 152 324 152 L448 152 Q478 152 500 170 L558 224 L604 238 Q616 244 616 262 L614 288 Z" fill="${esc(colorHex)}" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
      <!-- Windows -->
      <path d="M278 168 L374 168 L374 220 L226 220 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="3"/>
      <path d="M390 168 L474 168 L534 220 L390 220 Z" fill="#bae6fd" stroke="#0f172a" stroke-width="3"/>
      <!-- Door Handles & Trim -->
      <line x1="382" y1="224" x2="382" y2="284" stroke="#0f172a" stroke-width="2.5" opacity="0.45"/>
      <rect x="326" y="234" width="22" height="5" rx="2.5" fill="#0f172a" opacity="0.6"/>
      <rect x="430" y="234" width="22" height="5" rx="2.5" fill="#0f172a" opacity="0.6"/>
      <!-- Headlight & Tail Light -->
      <path d="M582 240 L612 246 L612 262 L584 260 Z" fill="#fef08a" stroke="#f59e0b" stroke-width="2"/>
      <rect x="150" y="244" width="16" height="16" rx="4" fill="#ef4444" stroke="#991b1b" stroke-width="2"/>
      <!-- Alloy Wheels -->
      <circle cx="248" cy="294" r="42" fill="#1e293b" stroke="#0f172a" stroke-width="8"/>
      <circle cx="248" cy="294" r="21" fill="#cbd5e1"/>
      <circle cx="248" cy="294" r="8" fill="#475569"/>
      <circle cx="516" cy="294" r="42" fill="#1e293b" stroke="#0f172a" stroke-width="8"/>
      <circle cx="516" cy="294" r="21" fill="#cbd5e1"/>
      <circle cx="516" cy="294" r="8" fill="#475569"/>
      <!-- Commercial Plate -->
      <rect x="312" y="348" width="136" height="32" rx="6" fill="${plateBg}" stroke="${plateBorder}" stroke-width="2.5"/>
      <text x="380" y="369" text-anchor="middle" font-family="monospace, Arial" font-size="14" font-weight="bold" fill="#0f172a">${esc(plate)}</text>
    `;
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="760" height="470" viewBox="0 0 760 470">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#eaf2ff"/>
          <stop offset="100%" stop-color="#f8fafc"/>
        </linearGradient>
      </defs>
      <rect width="760" height="470" rx="22" fill="url(#sky)"/>
      <rect width="760" height="80" rx="22" fill="#0f294a"/>
      <text x="30" y="40" font-family="Arial" font-size="20" font-weight="bold" fill="#ffffff">YELLARIDE VEHICLE PHOTO · ${esc(angle.toUpperCase())}</text>
      <text x="30" y="64" font-family="Arial" font-size="13.5" fill="#93c5fd">${esc(model)} · ${esc(type)} · ${esc(colorName)} · ${esc(year)}</text>
      <rect x="${pillX}" y="20" width="${pillW}" height="38" rx="19" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.22)"/>
      <circle cx="${pillX + 22}" cy="39" r="9.5" fill="${esc(colorHex)}" stroke="#ffffff" stroke-width="2"/>
      <text x="${pillX + 39}" y="44" font-family="Arial" font-size="13" font-weight="bold" fill="#ffffff">${esc(colorName)}</text>
      ${silhouette}
      <text x="30" y="438" font-family="Arial" font-size="14" font-weight="bold" fill="#334155">Driver: ${esc(driver.name)} (${esc(driver.id)})</text>
      <text x="730" y="438" text-anchor="end" font-family="Arial" font-size="13" fill="#64748b">Demo Inspection Photo · Verified via Driver App</text>
    </svg>
  `;
  return toDataUri(svg);
}

export function createDocumentPreviewSvg(type, side, driver) {
  if (type === 'vehiclePhotos') {
    return createVehiclePhotoSvg(driver, side);
  }

  const doc = driver.docs?.[type] || {};
  const docNum = doc.number || `${type.toUpperCase()}-${driver.id}`;
  const dob = driver.dob || '14 Aug 1994';
  const address = driver.address || `${driver.city || 'Visakhapatnam'}, Andhra Pradesh`;
  const plate = driver.plateNumber || driver.vehicleNumber || 'AP31 AB 1234';
  const colorName = driver.vehicleColor || 'Pearl White';
  const year = driver.manufactureYear || 2023;

  if (type === 'aadhaar') {
    const isBack = side === 'Back';
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="760" height="470" viewBox="0 0 760 470">
        <rect width="760" height="470" rx="22" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>
        <rect x="0" y="0" width="760" height="24" rx="10" fill="#f97316"/>
        <rect x="0" y="24" width="760" height="22" fill="#ffffff"/>
        <rect x="0" y="46" width="760" height="20" fill="#16a34a"/>
        <text x="380" y="40" text-anchor="middle" font-family="Arial" font-size="17" font-weight="bold" fill="#0f172a">UNIQUE IDENTIFICATION · DEMO AADHAAR (${esc(side.toUpperCase())})</text>
        ${isBack ? `
          <rect x="44" y="102" width="430" height="215" rx="14" fill="#f8fafc" stroke="#e2e8f0"/>
          <text x="66" y="140" font-family="Arial" font-size="18" font-weight="bold" fill="#0f172a">Residential Address</text>
          <text x="66" y="176" font-family="Arial" font-size="17" fill="#334155">S/O Registered Guardian</text>
          <text x="66" y="208" font-family="Arial" font-size="17" fill="#334155">${esc(address)}</text>
          <text x="66" y="240" font-family="Arial" font-size="16" fill="#475569">PIN: 530017 · Mobile: +91 ${esc(driver.phone)}</text>
          <rect x="515" y="102" width="195" height="195" rx="14" fill="#f1f5f9" stroke="#cbd5e1"/>
          <rect x="542" y="128" width="140" height="140" fill="#0f172a" opacity="0.14"/>
          <text x="612" y="205" text-anchor="middle" font-family="monospace" font-size="18" font-weight="bold" fill="#0f172a">QR CODE</text>
        ` : `
          <rect x="44" y="102" width="150" height="180" rx="14" fill="#dbeafe" stroke="#93c5fd" stroke-width="2"/>
          <circle cx="119" cy="164" r="34" fill="#2563eb" opacity="0.85"/>
          <path d="M68 258 Q119 212 170 258" fill="#1d4ed8" opacity="0.85"/>
          <text x="119" y="274" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#1e3a8a">ID PHOTO</text>
          <text x="225" y="138" font-family="Arial" font-size="24" font-weight="bold" fill="#0f172a">${esc(driver.name)}</text>
          <text x="225" y="174" font-family="Arial" font-size="17" fill="#334155">DOB: ${esc(dob)}   ·   Gender: ${esc(driver.gender || 'Male')}</text>
          <text x="225" y="208" font-family="Arial" font-size="17" fill="#334155">City: ${esc(driver.city)}</text>
          <text x="225" y="242" font-family="Arial" font-size="16" fill="#475569">Driver ID: ${esc(driver.id)}</text>
          <rect x="225" y="262" width="215" height="32" rx="8" fill="#ecfdf5" stroke="#86efac"/>
          <text x="242" y="283" font-family="Arial" font-size="14" font-weight="bold" fill="#166534">Masked KYC Format</text>
        `}
        <line x1="44" y1="346" x2="716" y2="346" stroke="#e2e8f0" stroke-width="2"/>
        <text x="380" y="394" text-anchor="middle" font-family="monospace, Arial" font-size="34" font-weight="bold" letter-spacing="4" fill="#0f172a">${esc(docNum)}</text>
        <text x="380" y="436" text-anchor="middle" font-family="Arial" font-size="15" font-weight="bold" fill="#dc2626">DEMO PREVIEW ONLY — NOT AN OFFICIAL GOVERNMENT ID</text>
      </svg>
    `;
    return toDataUri(svg);
  }

  if (type === 'license') {
    const isBack = side === 'Back';
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="760" height="470" viewBox="0 0 760 470">
        <rect width="760" height="470" rx="22" fill="#f8fbff" stroke="#93c5fd" stroke-width="3"/>
        <rect width="760" height="84" rx="20" fill="#1e3a8a"/>
        <text x="36" y="40" font-family="Arial" font-size="22" font-weight="bold" fill="#ffffff">INDIAN UNION DRIVING LICENCE · ${esc(side.toUpperCase())}</text>
        <text x="36" y="66" font-family="Arial" font-size="14" fill="#bfdbfe">Andhra Pradesh Transport Department · Demo Verification Card</text>
        ${isBack ? `
          <rect x="40" y="114" width="680" height="236" rx="14" fill="#ffffff" stroke="#cbd5e1"/>
          <text x="66" y="156" font-family="Arial" font-size="19" font-weight="bold" fill="#0f172a">Authorized Vehicle Classes</text>
          <text x="66" y="194" font-family="Arial" font-size="18" fill="#1d4ed8">MCWG (Motorcycle)  ·  3W-TR (Auto)  ·  LMV-TR (Cab)</text>
          <text x="66" y="236" font-family="Arial" font-size="16" fill="#334155">Valid Till: ${esc(doc.expiry || '2030-12-31')}   ·   Blood Group: ${esc(driver.bloodGroup || 'O+')}</text>
          <text x="66" y="274" font-family="Arial" font-size="16" fill="#334155">Emergency Contact: ${esc(driver.emergencyContact || '+91 98765 00000')}</text>
          <text x="66" y="314" font-family="Arial" font-size="15" fill="#64748b">Address: ${esc(address)}</text>
        ` : `
          <rect x="42" y="114" width="144" height="176" rx="14" fill="#e0e7ff" stroke="#818cf8" stroke-width="2"/>
          <circle cx="114" cy="174" r="32" fill="#3730a3" opacity="0.85"/>
          <path d="M66 262 Q114 218 162 262" fill="#312e81" opacity="0.85"/>
          <text x="114" y="280" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#312e81">DRIVER PHOTO</text>
          <text x="216" y="144" font-family="monospace, Arial" font-size="22" font-weight="bold" fill="#1d4ed8">${esc(docNum)}</text>
          <text x="216" y="182" font-family="Arial" font-size="22" font-weight="bold" fill="#0f172a">${esc(driver.name)}</text>
          <text x="216" y="218" font-family="Arial" font-size="16" fill="#334155">DOB: ${esc(dob)}   ·   Class: ${esc(driver.vehicle === 'Bike' ? 'MCWG' : driver.vehicle === 'Auto' ? '3W-TR' : 'LMV-TR')}</text>
          <text x="216" y="252" font-family="Arial" font-size="16" fill="#334155">Valid Till: ${esc(doc.expiry || '2030-12-31')}</text>
          <text x="216" y="286" font-family="Arial" font-size="16" fill="#475569">Issued: RTO Visakhapatnam (${esc(driver.city)})</text>
        `}
        <text x="380" y="424" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="#dc2626">DEMO VERIFICATION CARD — SAMPLE DATA ONLY</text>
      </svg>
    `;
    return toDataUri(svg);
  }

  const title = {
    pan: 'PAN Tax Identity Card',
    rc: 'Vehicle Registration Certificate (RC)',
    insurance: 'Comprehensive Vehicle Insurance',
    fitness: 'Vehicle Fitness Certificate (FC)',
    permit: 'Commercial Vehicle Permit',
    pollution: 'Pollution Under Control (PUC)'
  }[type] || 'KYC Document';

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="760" height="470" viewBox="0 0 760 470">
      <rect width="760" height="470" rx="22" fill="#f8fbff" stroke="#cbd5e1" stroke-width="3"/>
      <rect width="760" height="86" rx="20" fill="#123b80"/>
      <text x="36" y="42" font-family="Arial" font-size="22" font-weight="bold" fill="#ffffff">${esc(title.toUpperCase())}</text>
      <text x="36" y="68" font-family="Arial" font-size="14" fill="#bfdbfe">Side: ${esc(side)} · YellaRide Compliance Preview</text>
      <rect x="36" y="114" width="688" height="252" rx="16" fill="#ffffff" stroke="#d8e3f2"/>
      <text x="64" y="162" font-family="Arial" font-size="21" font-weight="bold" fill="#0f172a">${esc(driver.name)} (${esc(driver.id)})</text>
      <text x="64" y="204" font-family="monospace, Arial" font-size="20" font-weight="bold" fill="#1d4ed8">Ref No: ${esc(docNum)}</text>
      <text x="64" y="246" font-family="Arial" font-size="18" fill="#334155">Vehicle: ${esc(driver.model || driver.vehicleModel)} (${esc(driver.vehicle)}) · ${esc(colorName)} · ${esc(year)}</text>
      <text x="64" y="284" font-family="Arial" font-size="18" fill="#334155">Number Plate: ${esc(plate)}</text>
      <text x="64" y="324" font-family="Arial" font-size="16" fill="#64748b">Valid Till: ${esc(doc.expiry || 'Lifetime / No Expiry')}</text>
      <text x="380" y="426" text-anchor="middle" font-family="Arial" font-size="16" font-weight="bold" fill="#dc2626">DEMO DOCUMENT PREVIEW — SAMPLE RECORD</text>
    </svg>
  `;
  return toDataUri(svg);
}
