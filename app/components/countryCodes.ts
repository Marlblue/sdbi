export type Country = {
  name: string;
  iso2: string;
  dial: string;
};

// Derives the flag emoji from an ISO 3166-1 alpha-2 code
// (regional indicator symbols are offset from ASCII letters by 0x1F1E6 - 'A')
export function flagEmoji(iso2: string): string {
  return iso2
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(char.charCodeAt(0) + 0x1f1e6 - 65));
}

/**
 * Menyaring daftar negara untuk kotak cari di dropdown kode telepon.
 *
 * Orang mencari dengan tiga cara: nama ("mala"), kode yang mereka hafal
 * ("+60" atau "60"), atau kode ISO ("MY"). Kode ISO hanya dicocokkan utuh,
 * karena dua huruf sebagai awalan akan menjaring hampir semua nama.
 * Nama yang diawali kueri naik ke atas supaya "in" menampilkan India dan
 * Indonesia lebih dulu, bukan Argentina.
 */
export function cariNegara(list: Country[], query: string): Country[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;

  const digits = q.replace(/^\+/, '');
  const isDial = /^\d+$/.test(digits);

  const cocok = list.filter((c) => {
    if (isDial) return c.dial.startsWith(digits);
    const name = c.name.toLowerCase();
    return name.includes(q) || c.iso2.toLowerCase() === q;
  });

  if (isDial) {
    // Kode yang persis sama didahulukan: "1" harus memunculkan Amerika
    // Serikat sebelum Bahama (1242) dan kawan-kawannya.
    return cocok.sort((a, b) => Number(b.dial === digits) - Number(a.dial === digits));
  }
  return cocok.sort(
    (a, b) => Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)),
  );
}

export const countries: Country[] = [
  { name: 'Indonesia', iso2: 'ID', dial: '62' },
  { name: 'Malaysia', iso2: 'MY', dial: '60' },
  { name: 'Singapura', iso2: 'SG', dial: '65' },
  { name: 'Brunei', iso2: 'BN', dial: '673' },
  { name: 'Thailand', iso2: 'TH', dial: '66' },
  { name: 'Vietnam', iso2: 'VN', dial: '84' },
  { name: 'Filipina', iso2: 'PH', dial: '63' },
  { name: 'Kamboja', iso2: 'KH', dial: '855' },
  { name: 'Laos', iso2: 'LA', dial: '856' },
  { name: 'Myanmar', iso2: 'MM', dial: '95' },
  { name: 'Timor Leste', iso2: 'TL', dial: '670' },
  { name: 'Afghanistan', iso2: 'AF', dial: '93' },
  { name: 'Albania', iso2: 'AL', dial: '355' },
  { name: 'Aljazair', iso2: 'DZ', dial: '213' },
  { name: 'Amerika Serikat', iso2: 'US', dial: '1' },
  { name: 'Andorra', iso2: 'AD', dial: '376' },
  { name: 'Angola', iso2: 'AO', dial: '244' },
  { name: 'Arab Saudi', iso2: 'SA', dial: '966' },
  { name: 'Argentina', iso2: 'AR', dial: '54' },
  { name: 'Armenia', iso2: 'AM', dial: '374' },
  { name: 'Australia', iso2: 'AU', dial: '61' },
  { name: 'Austria', iso2: 'AT', dial: '43' },
  { name: 'Azerbaijan', iso2: 'AZ', dial: '994' },
  { name: 'Bahama', iso2: 'BS', dial: '1242' },
  { name: 'Bahrain', iso2: 'BH', dial: '973' },
  { name: 'Bangladesh', iso2: 'BD', dial: '880' },
  { name: 'Barbados', iso2: 'BB', dial: '1246' },
  { name: 'Belanda', iso2: 'NL', dial: '31' },
  { name: 'Belarus', iso2: 'BY', dial: '375' },
  { name: 'Belgia', iso2: 'BE', dial: '32' },
  { name: 'Belize', iso2: 'BZ', dial: '501' },
  { name: 'Benin', iso2: 'BJ', dial: '229' },
  { name: 'Bhutan', iso2: 'BT', dial: '975' },
  { name: 'Bolivia', iso2: 'BO', dial: '591' },
  { name: 'Bosnia dan Herzegovina', iso2: 'BA', dial: '387' },
  { name: 'Botswana', iso2: 'BW', dial: '267' },
  { name: 'Brasil', iso2: 'BR', dial: '55' },
  { name: 'Bulgaria', iso2: 'BG', dial: '359' },
  { name: 'Burkina Faso', iso2: 'BF', dial: '226' },
  { name: 'Burundi', iso2: 'BI', dial: '257' },
  { name: 'Chad', iso2: 'TD', dial: '235' },
  { name: 'Chile', iso2: 'CL', dial: '56' },
  { name: 'China', iso2: 'CN', dial: '86' },
  { name: 'Denmark', iso2: 'DK', dial: '45' },
  { name: 'Djibouti', iso2: 'DJ', dial: '253' },
  { name: 'Dominika', iso2: 'DM', dial: '1767' },
  { name: 'Ekuador', iso2: 'EC', dial: '593' },
  { name: 'El Salvador', iso2: 'SV', dial: '503' },
  { name: 'Eritrea', iso2: 'ER', dial: '291' },
  { name: 'Estonia', iso2: 'EE', dial: '372' },
  { name: 'Eswatini', iso2: 'SZ', dial: '268' },
  { name: 'Ethiopia', iso2: 'ET', dial: '251' },
  { name: 'Fiji', iso2: 'FJ', dial: '679' },
  { name: 'Finlandia', iso2: 'FI', dial: '358' },
  { name: 'Gabon', iso2: 'GA', dial: '241' },
  { name: 'Gambia', iso2: 'GM', dial: '220' },
  { name: 'Georgia', iso2: 'GE', dial: '995' },
  { name: 'Ghana', iso2: 'GH', dial: '233' },
  { name: 'Grenada', iso2: 'GD', dial: '1473' },
  { name: 'Guatemala', iso2: 'GT', dial: '502' },
  { name: 'Guinea', iso2: 'GN', dial: '224' },
  { name: 'Guinea-Bissau', iso2: 'GW', dial: '245' },
  { name: 'Guinea Khatulistiwa', iso2: 'GQ', dial: '240' },
  { name: 'Guyana', iso2: 'GY', dial: '592' },
  { name: 'Haiti', iso2: 'HT', dial: '509' },
  { name: 'Honduras', iso2: 'HN', dial: '504' },
  { name: 'Hong Kong', iso2: 'HK', dial: '852' },
  { name: 'Hongaria', iso2: 'HU', dial: '36' },
  { name: 'India', iso2: 'IN', dial: '91' },
  { name: 'Inggris', iso2: 'GB', dial: '44' },
  { name: 'Irak', iso2: 'IQ', dial: '964' },
  { name: 'Iran', iso2: 'IR', dial: '98' },
  { name: 'Irlandia', iso2: 'IE', dial: '353' },
  { name: 'Islandia', iso2: 'IS', dial: '354' },
  { name: 'Israel', iso2: 'IL', dial: '972' },
  { name: 'Italia', iso2: 'IT', dial: '39' },
  { name: 'Jamaika', iso2: 'JM', dial: '1876' },
  { name: 'Jepang', iso2: 'JP', dial: '81' },
  { name: 'Jerman', iso2: 'DE', dial: '49' },
  { name: 'Kamerun', iso2: 'CM', dial: '237' },
  { name: 'Kanada', iso2: 'CA', dial: '1' },
  { name: 'Kazakhstan', iso2: 'KZ', dial: '7' },
  { name: 'Kenya', iso2: 'KE', dial: '254' },
  { name: 'Kirgizstan', iso2: 'KG', dial: '996' },
  { name: 'Kolombia', iso2: 'CO', dial: '57' },
  { name: 'Komoro', iso2: 'KM', dial: '269' },
  { name: 'Republik Kongo', iso2: 'CG', dial: '242' },
  { name: 'Republik Demokratik Kongo', iso2: 'CD', dial: '243' },
  { name: 'Korea Selatan', iso2: 'KR', dial: '82' },
  { name: 'Korea Utara', iso2: 'KP', dial: '850' },
  { name: 'Kosta Rika', iso2: 'CR', dial: '506' },
  { name: 'Kroasia', iso2: 'HR', dial: '385' },
  { name: 'Kuba', iso2: 'CU', dial: '53' },
  { name: 'Kuwait', iso2: 'KW', dial: '965' },
  { name: 'Latvia', iso2: 'LV', dial: '371' },
  { name: 'Lebanon', iso2: 'LB', dial: '961' },
  { name: 'Lesotho', iso2: 'LS', dial: '266' },
  { name: 'Liberia', iso2: 'LR', dial: '231' },
  { name: 'Libya', iso2: 'LY', dial: '218' },
  { name: 'Liechtenstein', iso2: 'LI', dial: '423' },
  { name: 'Lituania', iso2: 'LT', dial: '370' },
  { name: 'Luksemburg', iso2: 'LU', dial: '352' },
  { name: 'Madagaskar', iso2: 'MG', dial: '261' },
  { name: 'Makedonia Utara', iso2: 'MK', dial: '389' },
  { name: 'Maladewa', iso2: 'MV', dial: '960' },
  { name: 'Malawi', iso2: 'MW', dial: '265' },
  { name: 'Mali', iso2: 'ML', dial: '223' },
  { name: 'Malta', iso2: 'MT', dial: '356' },
  { name: 'Maroko', iso2: 'MA', dial: '212' },
  { name: 'Mauritania', iso2: 'MR', dial: '222' },
  { name: 'Mauritius', iso2: 'MU', dial: '230' },
  { name: 'Meksiko', iso2: 'MX', dial: '52' },
  { name: 'Mesir', iso2: 'EG', dial: '20' },
  { name: 'Moldova', iso2: 'MD', dial: '373' },
  { name: 'Monako', iso2: 'MC', dial: '377' },
  { name: 'Mongolia', iso2: 'MN', dial: '976' },
  { name: 'Montenegro', iso2: 'ME', dial: '382' },
  { name: 'Mozambik', iso2: 'MZ', dial: '258' },
  { name: 'Namibia', iso2: 'NA', dial: '264' },
  { name: 'Nepal', iso2: 'NP', dial: '977' },
  { name: 'Nigeria', iso2: 'NG', dial: '234' },
  { name: 'Niger', iso2: 'NE', dial: '227' },
  { name: 'Norwegia', iso2: 'NO', dial: '47' },
  { name: 'Oman', iso2: 'OM', dial: '968' },
  { name: 'Pakistan', iso2: 'PK', dial: '92' },
  { name: 'Palestina', iso2: 'PS', dial: '970' },
  { name: 'Panama', iso2: 'PA', dial: '507' },
  { name: 'Pantai Gading', iso2: 'CI', dial: '225' },
  { name: 'Papua Nugini', iso2: 'PG', dial: '675' },
  { name: 'Paraguay', iso2: 'PY', dial: '595' },
  { name: 'Peru', iso2: 'PE', dial: '51' },
  { name: 'Polandia', iso2: 'PL', dial: '48' },
  { name: 'Portugal', iso2: 'PT', dial: '351' },
  { name: 'Prancis', iso2: 'FR', dial: '33' },
  { name: 'Qatar', iso2: 'QA', dial: '974' },
  { name: 'Republik Afrika Tengah', iso2: 'CF', dial: '236' },
  { name: 'Republik Ceko', iso2: 'CZ', dial: '420' },
  { name: 'Republik Dominika', iso2: 'DO', dial: '1809' },
  { name: 'Rumania', iso2: 'RO', dial: '40' },
  { name: 'Rusia', iso2: 'RU', dial: '7' },
  { name: 'Rwanda', iso2: 'RW', dial: '250' },
  { name: 'Selandia Baru', iso2: 'NZ', dial: '64' },
  { name: 'Senegal', iso2: 'SN', dial: '221' },
  { name: 'Serbia', iso2: 'RS', dial: '381' },
  { name: 'Sierra Leone', iso2: 'SL', dial: '232' },
  { name: 'Siprus', iso2: 'CY', dial: '357' },
  { name: 'Slovenia', iso2: 'SI', dial: '386' },
  { name: 'Slowakia', iso2: 'SK', dial: '421' },
  { name: 'Somalia', iso2: 'SO', dial: '252' },
  { name: 'Spanyol', iso2: 'ES', dial: '34' },
  { name: 'Sri Lanka', iso2: 'LK', dial: '94' },
  { name: 'Sudan', iso2: 'SD', dial: '249' },
  { name: 'Sudan Selatan', iso2: 'SS', dial: '211' },
  { name: 'Suriah', iso2: 'SY', dial: '963' },
  { name: 'Suriname', iso2: 'SR', dial: '597' },
  { name: 'Swedia', iso2: 'SE', dial: '46' },
  { name: 'Swiss', iso2: 'CH', dial: '41' },
  { name: 'Tajikistan', iso2: 'TJ', dial: '992' },
  { name: 'Taiwan', iso2: 'TW', dial: '886' },
  { name: 'Tanzania', iso2: 'TZ', dial: '255' },
  { name: 'Togo', iso2: 'TG', dial: '228' },
  { name: 'Tonga', iso2: 'TO', dial: '676' },
  { name: 'Trinidad dan Tobago', iso2: 'TT', dial: '1868' },
  { name: 'Tunisia', iso2: 'TN', dial: '216' },
  { name: 'Turki', iso2: 'TR', dial: '90' },
  { name: 'Turkmenistan', iso2: 'TM', dial: '993' },
  { name: 'Uganda', iso2: 'UG', dial: '256' },
  { name: 'Ukraina', iso2: 'UA', dial: '380' },
  { name: 'Uni Emirat Arab', iso2: 'AE', dial: '971' },
  { name: 'Uruguay', iso2: 'UY', dial: '598' },
  { name: 'Uzbekistan', iso2: 'UZ', dial: '998' },
  { name: 'Vanuatu', iso2: 'VU', dial: '678' },
  { name: 'Venezuela', iso2: 'VE', dial: '58' },
  { name: 'Yaman', iso2: 'YE', dial: '967' },
  { name: 'Yordania', iso2: 'JO', dial: '962' },
  { name: 'Yunani', iso2: 'GR', dial: '30' },
  { name: 'Zambia', iso2: 'ZM', dial: '260' },
  { name: 'Zimbabwe', iso2: 'ZW', dial: '263' },
].sort((a, b) => a.name.localeCompare(b.name));

/** Negara untuk sebuah iso2, atau Indonesia kalau kodenya tidak dikenal. */
export function negaraAtauIndonesia(iso2: string): Country {
  return countries.find((c) => c.iso2 === iso2) ?? countries.find((c) => c.iso2 === 'ID')!;
}
