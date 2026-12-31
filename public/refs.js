/* Finds Bible references in typed or spoken text, in English, Kannada and Hindi.
   "jn 3 16", "John 3:16-18", "first corinthians thirteen four", "Psalm one hundred nineteen verse one hundred five",
   "ಯೋಹಾನ 3 16", "ಯೋಹಾನ ಮೂರನೇ ಅಧ್ಯಾಯ 16ನೇ ವಚನ", "यूहन्ना 3 16", "भजन संहिता 23 1"  ->  {b: book index 0-65, c, v, v2} */
(function (root) {
  const CODES = 'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'.split(' ');
  const EN = ['Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi', 'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'];
  // extra English names and short forms (numbered books get "1 ", "first " etc. added below)
  const EN_ALT = {
    GEN: 'gen ge gn genisis', EXO: 'ex exo exod exodos', LEV: 'lev lv levi', NUM: 'num nm nb numb', DEU: 'deut dt deu duet deuteronomy',
    JOS: 'josh jos', JDG: 'judg jdg jg jud judge', RUT: 'ru rth', SA: 'sam samuel sa sm', KI: 'kings king kgs ki kin', CH: 'chronicles chronicle chron chr ch',
    EZR: 'ezr', NEH: 'neh ne', EST: 'esth est', JOB: 'jb', PSA: 'ps psa psalm psalms pslm psm salm salms sams', PRO: 'prov pro pr prv proverb',
    ECC: 'eccl ecc eccles ecclesiastes qoh', SNG: 'song songs sos sng canticles song of songs songs of solomon', ISA: 'isa is isiah isaiah esaias',
    JER: 'jer je jr jeremiah', LAM: 'lam la', EZK: 'ezek eze ezk ezekial', DAN: 'dan da dn', HOS: 'hos ho', JOL: 'jl joel', AMO: 'am amos',
    OBA: 'obad ob', JON: 'jnh jonah', MIC: 'mic mc', NAM: 'nah na', HAB: 'hab hb habakuk', ZEP: 'zeph zep zephania', HAG: 'hag hg', ZEC: 'zech zec zc zechariah',
    MAL: 'mal ml', MAT: 'matt mt mat mathew matthews', MRK: 'mk mrk mr marks', LUK: 'lk luk lukes', JHN: 'jn jhn joh johns', ACT: 'ac act acts of the apostles',
    ROM: 'rom ro rm roman', CO: 'cor co corinthian corinthians', GAL: 'gal ga galatian', EPH: 'eph ephes ephesian', PHP: 'phil php pp philippian phillipians',
    COL: 'col colossian colosians', TH: 'thess th thes thessalonian thessalonians', TI: 'tim ti timothy', TIT: 'tit', PHM: 'philem phm philemon',
    HEB: 'heb hebrew', JAS: 'jas jm jam', PE: 'pet pe pt peter', JN: 'john jn jo joh', JUD: 'jude jud', REV: 'rev re rv revelations revelation of john'
  };
  // Hindi (BSI style names) and spoken short forms
  const HI = ['उत्पत्ति', 'निर्गमन', 'लैव्यव्यवस्था', 'गिनती', 'व्यवस्थाविवरण', 'यहोशू', 'न्यायियों', 'रूत', '1 शमूएल', '2 शमूएल', '1 राजाओं', '2 राजाओं', '1 इतिहास', '2 इतिहास', 'एज्रा', 'नहेम्याह', 'एस्तेर', 'अय्यूब', 'भजन संहिता', 'नीतिवचन', 'सभोपदेशक', 'श्रेष्ठगीत', 'यशायाह', 'यिर्मयाह', 'विलापगीत', 'यहेजकेल', 'दानिय्येल', 'होशे', 'योएल', 'आमोस', 'ओबद्याह', 'योना', 'मीका', 'नहूम', 'हबक्कूक', 'सपन्याह', 'हाग्गै', 'जकर्याह', 'मलाकी', 'मत्ती', 'मरकुस', 'लूका', 'यूहन्ना', 'प्रेरितों के काम', 'रोमियों', '1 कुरिन्थियों', '2 कुरिन्थियों', 'गलातियों', 'इफिसियों', 'फिलिप्पियों', 'कुलुस्सियों', '1 थिस्सलुनीकियों', '2 थिस्सलुनीकियों', '1 तीमुथियुस', '2 तीमुथियुस', 'तीतुस', 'फिलेमोन', 'इब्रानियों', 'याकूब', '1 पतरस', '2 पतरस', '1 यूहन्ना', '2 यूहन्ना', '3 यूहन्ना', 'यहूदा', 'प्रकाशितवाक्य'];
  const HI_ALT = { PSA: 'भजन भजनसंहिता', ACT: 'प्रेरितों प्रेरितो', REV: 'प्रकाशित प्रकाशितवाक्य', MRK: 'मरकुस मार्क', JHN: 'यूहन्ना योहन', MAT: 'मत्ती' };
  // Kannada spoken forms (the IRV names are added from the Bible file when it loads)
  const KN_ALT = {
    GEN: 'ಆದಿಕಾಂಡ', EXO: 'ವಿಮೋಚನಕಾಂಡ', PSA: 'ಕೀರ್ತನೆ ಕೀರ್ತನೆಗಳು ಕೀರ್ತನ', PRO: 'ಜ್ಞಾನೋಕ್ತಿ ಜ್ಞಾನೋಕ್ತಿಗಳು', ISA: 'ಯೆಶಾಯ ಯೆಶಾಯನು', JER: 'ಯೆರೆಮೀಯ',
    MAT: 'ಮತ್ತಾಯ ಮತ್ತಾಯನು', MRK: 'ಮಾರ್ಕ ಮಾರ್ಕನು', LUK: 'ಲೂಕ ಲೂಕನು', JHN: 'ಯೋಹಾನ ಯೋಹಾನನು ಯೋಹಾನನ', ACT: 'ಅಪೊಸ್ತಲರ ಕೃತ್ಯಗಳು ಅಪೊಸ್ತಲರ',
    ROM: 'ರೋಮಾ ರೋಮಾಪುರದವರಿಗೆ', HEB: 'ಇಬ್ರಿಯರಿಗೆ ಇಬ್ರಿಯ', JAS: 'ಯಾಕೋಬ ಯಾಕೋಬನು', REV: 'ಪ್ರಕಟನೆ ಪ್ರಕಟಣೆ', GAL: 'ಗಲಾತ್ಯ ಗಲಾತ್ಯದವರಿಗೆ', EPH: 'ಎಫೆಸ ಎಫೆಸದವರಿಗೆ',
    PHP: 'ಫಿಲಿಪ್ಪಿ ಫಿಲಿಪ್ಪಿಯವರಿಗೆ', COL: 'ಕೊಲೊಸ್ಸೆ ಕೊಲೊಸ್ಸೆಯವರಿಗೆ'
  };
  const ORD = { 1: ['1', 'first', 'one', 'i', '1st', 'ಮೊದಲನೇ', 'ಒಂದನೇ', '1ನೇ', 'पहला', 'पहली', 'प्रथम'], 2: ['2', 'second', 'two', 'ii', '2nd', 'ಎರಡನೇ', '2ನೇ', 'दूसरा', 'दूसरी', 'द्वितीय'], 3: ['3', 'third', 'three', 'iii', '3rd', 'ಮೂರನೇ', '3ನೇ', 'तीसरा', 'तीसरी', 'तृतीय'] };
  const FAMILY = { SA: ['1SA', '2SA'], KI: ['1KI', '2KI'], CH: ['1CH', '2CH'], CO: ['1CO', '2CO'], TH: ['1TH', '2TH'], TI: ['1TI', '2TI'], PE: ['1PE', '2PE'], JN: ['1JN', '2JN', '3JN'] };

  const norm = s => String(s || '').toLowerCase()
    .replace(/[\u0CE6-\u0CEF]/g, d => d.charCodeAt(0) - 0x0CE6).replace(/[\u0966-\u096F]/g, d => d.charCodeAt(0) - 0x0966)
    .replace(/(\d)(ನೇ|ನೆಯ|ನೆ|ರ|ವಾ|वां|वीं|वें|st|nd|rd|th)\b/g, '$1').replace(/(\d)(ನೇ|ನೆಯ)/g, '$1')
    .replace(/[.,;:!?'"()\[\]\u2013\u2014-]/g, ' ').replace(/\s+/g, ' ').trim();

  const AL = [];   // [aliasTokens[], bookIndex]
  function add(name, b) { const t = norm(name).split(' ').filter(Boolean); if (t.length && !AL.some(a => a[1] === b && a[0].join(' ') === t.join(' '))) AL.push([t, b]); }
  CODES.forEach((c, b) => { add(EN[b], b); add(HI[b], b); add(c.replace(/^(\d)/, '$1 '), b); });
  Object.entries(EN_ALT).forEach(([k, v]) => {
    const fam = FAMILY[k];
    v.match(/song of songs|songs of solomon|acts of the apostles|revelation of john|[^ ]+/g).forEach(alt => {
      if (fam) fam.forEach(code => { const n = +code[0]; ORD[n].forEach(o => add(o + ' ' + alt, CODES.indexOf(code))); });
      else add(alt, CODES.indexOf(k));
    });
  });
  [[HI_ALT], [KN_ALT]].forEach(([m]) => Object.entries(m).forEach(([k, v]) => v.split(' ').forEach(a => add(a, CODES.indexOf(k)))));
  // Hindi numbered books spoken as "पहला यूहन्ना" etc.
  CODES.forEach((c, b) => { if (/^\d/.test(c)) { const base = HI[b].replace(/^\d /, ''); ORD[+c[0]].forEach(o => add(o + ' ' + base, b)); } });
  // never treat these little words as book names on their own
  const STOP = new Set(['i', 'is', 'am', 'pp', 'ex', 'pr', 'ac', 'la', 'na', 'do', 'mr', 'ti', 'ch', 'co', 'th', 'pe', 'jo', 'ga', 'ro', 're', 'ne', 'ob', 'ml', 'mc', 'hg', 'hb', 'jl', 'ho', 'da', 'dn', 'je', 'jr', 'jb', 'nm', 'nb', 'gn', 'ge', 'lv', 'dt', 'jg', 'ru', 'zc', 'rm', 'mt', 'mk', 'lk', 'jn', 'jm', 'pt', 'rv', 'sm', 'sa', 'ki', 'jam', 'mat', 'act', 'col', 'job', 'am', 'ps']);

  function addKannadaNames(books) { (books || []).forEach((bk, b) => { [bk.n, bk.s].forEach(n => { if (n) { add(n, b); add(n.replace(/(ನು|ರು|ಗಳು|ವು)$/, ''), b); } }); }); AL.sort((a, b) => b[0].length - a[0].length); }
  AL.sort((a, b) => b[0].length - a[0].length);

  // number words -> digits (English, a few Kannada and Hindi)
  const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, to: null };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const KN = { 'ಒಂದು': 1, 'ಎರಡು': 2, 'ಮೂರು': 3, 'ನಾಲ್ಕು': 4, 'ಐದು': 5, 'ಆರು': 6, 'ಏಳು': 7, 'ಎಂಟು': 8, 'ಒಂಬತ್ತು': 9, 'ಹತ್ತು': 10, 'ಹನ್ನೊಂದು': 11, 'ಹನ್ನೆರಡು': 12, 'ಹದಿಮೂರು': 13, 'ಹದಿನಾಲ್ಕು': 14, 'ಹದಿನೈದು': 15, 'ಹದಿನಾರು': 16, 'ಹದಿನೇಳು': 17, 'ಹದಿನೆಂಟು': 18, 'ಹತ್ತೊಂಬತ್ತು': 19, 'ಇಪ್ಪತ್ತು': 20, 'ಮೊದಲನೇ': 1, 'ಒಂದನೇ': 1, 'ಎರಡನೇ': 2, 'ಮೂರನೇ': 3, 'ನಾಲ್ಕನೇ': 4, 'ಐದನೇ': 5, 'ಆರನೇ': 6, 'ಏಳನೇ': 7, 'ಎಂಟನೇ': 8, 'ಒಂಬತ್ತನೇ': 9, 'ಹತ್ತನೇ': 10, 'ಹದಿನಾರನೇ': 16, 'ಇಪ್ಪತ್ತನೇ': 20 };
  const HN = { 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19, 'बीस': 20 };
  function numbers(tokens) {
    const out = []; let i = 0;
    while (i < tokens.length) {
      const t = tokens[i];
      if (/^\d+$/.test(t)) { out.push(t); i++; continue; }
      if (KN[t] != null) { out.push(String(KN[t])); i++; continue; }
      if (HN[t] != null) { out.push(String(HN[t])); i++; continue; }
      if (ONES[t] != null || TENS[t] != null || (t === 'hundred' || t === 'a') && (TENS[tokens[i + 1]] != null || tokens[i + 1] === 'hundred')) {
        let n = 0, cur = 0, used = 0;
        while (i < tokens.length) {
          const w = tokens[i];
          if (w === 'a' && tokens[i + 1] === 'hundred') { i++; continue; }
          if (ONES[w] != null) { if (cur % 10 || (cur && cur < 20 && !used)) break; cur += ONES[w]; used++; i++; }
          else if (TENS[w] != null) { if (cur % 100) break; cur += TENS[w]; used++; i++; }
          else if (w === 'hundred') { cur = (cur || 1) * 100; used++; i++; }
          else if (w === 'and' && used && (TENS[tokens[i + 1]] != null || ONES[tokens[i + 1]] != null) && cur >= 100) { i++; }
          else break;
          if (ONES[w] != null && ONES[w] >= 10 && ONES[w] < 20) break;
        }
        out.push(String(n + cur)); continue;
      }
      out.push(t); i++;
    }
    return out;
  }
  const FILL = new Set(['chapter', 'chapters', 'verse', 'verses', 'vs', 'v', 'and', 'colon', 'ch', 'ಅಧ್ಯಾಯ', 'ಅಧ್ಯಾಯದ', 'ವಚನ', 'ವಚನಗಳು', 'ನೇ', 'अध्याय', 'पद', 'वचन', 'का', 'के', 'की', 'from', 'starting', 'at']);
  const RANGE = new Set(['to', 'through', 'till', 'until', 'upto', 'ರಿಂದ', 'ವರೆಗೆ', 'से', 'तक']);

  // all references found in a piece of text, in order
  function findAll(text, maxVerse) {
    const tk = numbers(norm(String(text || '').replace(/(\d)\s*[-\u2013]\s*(\d)/g, '$1 to $2')).replace(/(\d+)\s*:\s*(\d+)/g, '$1 $2').split(' ').filter(Boolean));
    const found = [];
    for (let i = 0; i < tk.length; i++) {
      let hit = null;
      for (const [al, b] of AL) {
        if (al.length === 1 && STOP.has(al[0]) && !/^\d/.test(tk[i + 1] || '')) continue;
        if (al.every((w, j) => tk[i + j] === w)) { hit = [al.length, b]; break; }
      }
      if (!hit) continue;
      let j = i + hit[0]; const nums = []; let range = false, v2 = null;
      while (j < tk.length && nums.length < 3) {
        const t = tk[j];
        if (/^\d+$/.test(t)) { if (range && nums.length >= 2) { v2 = +t; j++; break; } nums.push(+t); j++; }
        else if (FILL.has(t)) j++;
        else if (RANGE.has(t)) { range = true; j++; }
        else break;
      }
      if (!nums.length) continue;
      const c = nums[0], v = nums[1] || 1;
      if (v2 == null && range && nums[2]) v2 = nums[2];
      if (maxVerse) { const mv = maxVerse(hit[1], c); if (!mv || v > mv) continue; if (v2 && (v2 <= v || v2 > mv)) v2 = null; }
      found.push({ b: hit[1], c, v, v2: v2 || null, chapterOnly: nums.length === 1 });
      i = j - 1;
    }
    return found;
  }
  const label = (r, names) => (names ? names[r.b] : EN[r.b]).replace(/^Psalms$/, 'Psalm') + ' ' + r.c + (r.chapterOnly ? '' : ':' + r.v + (r.v2 ? '-' + r.v2 : ''));
  root.PBRef = { CODES, EN, HI, findAll, label, addKannadaNames, norm };
})(typeof window !== 'undefined' ? window : globalThis);
