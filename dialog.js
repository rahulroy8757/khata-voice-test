// Dukan Khata - conversation engine. Keeps whatever it understood, asks ONLY for what is missing,
// repeats back in simple words, and saves only after a clear "हाँ". Never restarts from zero.
// step(state, alternatives[]) -> { state, say, choices, listen, saved, cancelled }
(function (root) {
  'use strict';
  const P = root.KhataParser || (typeof require !== 'undefined' ? require('./parser.js') : null);

  const W = {
    sale: ['बिका', 'बिकी', 'बिके', 'बिक', 'बिक्री', 'बेचा', 'बेची', 'बेचे', 'बेच', 'बेचो', 'बेचें', 'सेल', 'becha', 'bika', 'sale'],
    credit: ['उधार', 'उधारी', 'उधर दिया', 'खाते में', 'खाता में', 'खाते पर', 'चढ़ा दो', 'चढ़ा दो', 'चढ़ाओ', 'बाद में देगा', 'बाद में देंगे', 'udhar', 'udhaar'],
    back: ['उधार का पैसा', 'पैसा आया उधार', 'वापस', 'लौटा', 'लौटाया', 'लौटाए', 'चुकाया', 'चुका', 'जमा', 'बकाया दिया', 'उधार दिया वापस', 'वसूल'],
    buy: ['माल लिया', 'माल लाए', 'माल लाया', 'माल आया', 'सामान आया', 'माल लिया', 'खरीदा', 'खरीद', 'मंगाया', 'एजेंसी', 'सप्लायर', 'होलसेल'],
    expense: ['खर्च', 'खर्चा', 'बिल', 'किराया', 'बिजली', 'मजदूरी', 'मज़दूरी', 'भाड़ा', 'पन्नी', 'चाय पानी'],
    home: ['घर', 'अपने लिए', 'बच्चों', 'बच्चे', 'सब्जी', 'सब्ज़ी', 'राशन', 'फीस', 'शादी', 'न्योता'],
    payOut: ['को दिया', 'को दिए', 'को दे दिया', 'को भेजा', 'को चुकाया'],
    cash: ['नकद', 'नगद', 'नगत', 'नक़द', 'कैश', 'केश', 'हाथ में', 'हाथो हाथ', 'cash', 'nakad', 'nagad'],
    upi: ['फोन से', 'फ़ोन से', 'फोनपे', 'फ़ोनपे', 'फोन पे', 'फ़ोन पे', 'पेटीएम', 'गूगल पे', 'यूपीआई', 'upi', 'ऑनलाइन', 'online', 'qr', 'क्यूआर', 'स्कैन', 'मोबाइल से'],
    yes: ['हाँ', 'हां', 'हा', 'हम्म', 'हूं', 'हओ', 'हँ', 'हां हो', 'ठीक बा', 'सही बा', 'हव', 'हौ', 'सही', 'ठीक', 'जी', 'बिल्कुल', 'ओके', 'ok', 'okay', 'yes', 'haan', 'han', 'लिख लो', 'लिखो', 'कर दो'],
    no: ['नहीं', 'नही', 'नाहीं', 'ना हो', 'ना', 'गलत', 'नो', 'no', 'nahi', 'मत'],
    cancel: ['रद्द', 'छोड़ो', 'छोड़ दो', 'रहने दो', 'कैंसल', 'cancel', 'बंद करो', 'हटाओ सब'],
  };
  const KINDS = {
    'बिक्री': '🛒 सामान बेचा',
    'उधार बिक्री': '📒 उधार दिया',
    'उधार वापसी': '💰 उधार का पैसा आया',
    'माल खरीद': '📦 माल लिया',
    'खर्च': '💸 खर्चा',
  };
  const ITEMS = ['आटा', 'चावल', 'दाल', 'चीनी', 'तेल', 'नमक', 'साबुन', 'शैंपू', 'शहद', 'च्यवनप्राश', 'बिस्कुट', 'चायपत्ती', 'चाय पत्ती', 'सर्फ', 'मंजन', 'दवा', 'दवाई', 'गोली', 'चूर्ण', 'घी', 'मसाला', 'हल्दी', 'सत्तू', 'सामान', 'माल'];
  const NOT_NAME = new Set(['आज', 'अभी', 'माल', 'सामान', 'पैसा', 'पैसे', 'रु', 'रुपये', 'का', 'की', 'के', 'ने', 'को', 'से', 'में', 'है', 'था', 'हैं', 'ग्राहक', 'मैंने', 'हमने', 'उससे', 'उसने', 'उसको', 'वो', 'वह', 'एक', 'दो', 'और', 'भी', 'तो', 'जी', 'हाँ', 'हां', 'नहीं', 'ना', 'उम्म', 'हम्म', 'अरे', 'अच्छा', 'सुनो', 'भाई', 'बोलो', 'लिखो', 'हुआ', 'हुई', 'गया', 'गई', 'था', 'थी', 'वाला', 'वाली', 'कुल', 'टोटल', 'दिया', 'दिए', 'लिया', 'आया', 'बेचा', 'उधार', 'नकद', 'नगद', 'कैश', 'घर', 'दुकान', 'फोन', 'फ़ोन', 'मोबाइल', 'हाथ', 'हाथों', 'नोट', 'खुल्ला', 'छुट्टा', 'खाता', 'खाते', 'खातें', 'चढ़ा', 'चढ़ा', 'चढ़ाओ', 'चढ़ाना', 'लिख', 'लिखना', 'डाल', 'डालो', 'कर', 'करो', 'दो', 'दे', 'देना']);

  // What this phone has learnt from its own shopkeeper (kept only on the phone).
  // words: spoken word -> kind he meant (learnt when he had to tap a button); names: confirmed customer/supplier names.
  const mem = { words: {}, names: [] , save: null };
  function setMemory(m, save) { mem.words = (m && m.words) || {}; mem.names = (m && m.names) || []; mem.save = save || null; }
  function persist() { if (mem.save) try { mem.save({ words: mem.words, names: mem.names }); } catch {} }
  function near(a, b) { // same name heard slightly differently: रामू / रामु / रामूं
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 3) return false;
    let i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return diff + (a.length - i) + (b.length - j) <= 1;
  }
  const knownName = w => mem.names.find(nm => nm.split(' ').some(part => near(part, w)));

  const has = (t, list) => list.some(k => t.includes(k));
  // Whole-word / whole-phrase match, for yes / no / cancel.
  const hasWord = (t, list) => { const pad = ' ' + t + ' '; return list.some(k => pad.includes(' ' + k + ' ')); };
  const FILL = new Set(['जी', 'हो', 'भाई', 'ठीक', 'है', 'बा', 'सही', 'बिल्कुल', 'हाँ', 'हां', 'लिख', 'लो', 'दो', 'ओके', 'ok', 'yes', 'हओ', 'हँ', 'हव', 'हौ', 'हा', 'हम्म', 'हूं']);
  // A clear yes: a yes word, no "no" word, and nothing else of substance in the sentence.
  const clearYes = t => hasWord(t, W.yes) && !hasWord(t, W.no) && words(t).every(w => FILL.has(w));
  const words = t => P.norm(t).split(' ').filter(Boolean);
  const isFiller = w => NOT_NAME.has(w) || /^\d/.test(w) || ITEMS.includes(w) || Object.values(W).some(l => l.includes(w));

  function nameNear(t) {
    const w = words(t);
    // a person is marked by को/ने/से/का/की/के — take the first one in the sentence; में/पर (a place) only if nothing else
    for (const marks of [['को', 'ने', 'से', 'का', 'की', 'के'], ['में', 'पर']]) for (let k = 1; k < w.length; k++) {
      if (marks.includes(w[k]) && !isFiller(w[k - 1])) {
        const two = k > 1 && !isFiller(w[k - 2]) && !['आज', 'कल'].includes(w[k - 2]) ? w[k - 2] + ' ' : '';
        return (two + w[k - 1]).trim();
      }
    }
    return null;
  }
  function bareName(t) { // answer to "नाम बोलिए": "रामू", "रामू जी", "वो रामू"
    const w = words(t).filter(x => !isFiller(x) && x !== 'जी' && x !== 'नाम');
    return w.length && w.length <= 3 ? w.join(' ') : null;
  }

  // Read every slot we can from one utterance (lenient, order-free).
  function extract(t) {
    const n = P.norm(t), s = {};
    const a = P.amounts(t);
    if (a.length) s.amount = a[0];
    if (a.length >= 2) { s.paid = a[1]; if (a.length >= 3) s.due = a[2]; }
    if (has(n, W.home)) s.scope = 'घर';
    if (has(n, W.sale)) s.kind = has(n, W.credit) ? 'उधार बिक्री' : 'बिक्री';
    else if (has(n, W.credit) && !has(n, W.back)) s.kind = 'उधार बिक्री';
    else if (has(n, W.back)) s.kind = 'उधार वापसी';
    else if (has(n, W.buy)) s.kind = 'माल खरीद';
    else if (has(n, W.expense) || s.scope === 'घर') s.kind = 'खर्च';
    else if (n.includes('ने') && has(n, ['दिया', 'दिए', 'दी'])) s.kind = 'उधार वापसी?';
    else if (has(n, W.payOut)) s.kind = 'माल खरीद?';
    if (!s.kind) {
      const counts = {};
      for (const w of n.split(' ')) { const k = mem.words[w]; if (k) counts[k] = (counts[k] || 0) + 1; }
      const best = Object.keys(counts).sort((x, y) => counts[y] - counts[x])[0];
      if (best) { s.kind = best; if (best === 'उधार बिक्री' && !s.mode) s.mode = 'उधार'; }
    }
    if (has(n, W.upi)) s.mode = 'फ़ोनपे';
    else if (has(n, W.cash)) s.mode = 'नकद';
    else if (s.kind === 'उधार बिक्री') s.mode = 'उधार';
    const item = ITEMS.filter(x => x !== 'सामान' && x !== 'माल').find(x => n.includes(x));
    if (item) s.item = item;
    let name = nameNear(n);
    if (!name) for (const w of n.split(' ')) { const k = knownName(w); if (k) { name = k; break; } }
    else { const k = knownName(name.split(' ').pop()); if (k) name = k; }
    if (name) s.party = name;
    else {
      const rest = words(t).filter(x => !isFiller(x));
      // A loose word may be a name; it only counts while collecting, never as an answer to "ठीक?".
      if (!Object.keys(s).length) { if (rest.length && rest.length <= 2 && words(t).length <= 2) s.partyGuess = rest.join(' '); }
      else if ((s.amount != null || s.kind) && rest.length >= 1 && rest.length <= 2) s.partyGuess = rest.join(' ');
    }
    return s;
  }

  function bestOf(alts) { // choose the alternative that tells us the most
    let best = null, bestScore = -1;
    for (const a of alts) {
      const s = extract(a.t);
      const score = Object.keys(s).length + (a.c || 0) * 0.5;
      if (score > bestScore) { best = { text: a.t, slots: s }; bestScore = score; }
    }
    return best;
  }

  const rs = p => (p / 100).toLocaleString('hi-IN') + ' रुपये';
  function summary(d) {
    const kind = d.kind, amt = d.amount != null ? rs(d.amount) : '';
    const it = d.item ? ' का ' + d.item : '';
    const mode = d.mode === 'फ़ोनपे' ? 'फ़ोन से' : 'नगद';
    if (kind === 'बिक्री') return `${d.party ? d.party + ' को ' : ''}${amt}${it || ' का सामान'} बेचा, ${mode}`;
    if (kind === 'उधार बिक्री') return `${d.party} को ${amt}${it || ' का सामान'} उधार`;
    if (kind === 'उधार वापसी') return `${d.party} ने उधार का ${amt} लौटाया, ${mode}`;
    if (kind === 'माल खरीद') return `${d.party ? d.party + ' से ' : ''}${amt} का माल खरीदा` + (d.paid != null ? `, ${rs(d.paid)} ${mode} दिए, ${rs(d.due ?? (d.amount - d.paid))} बाकी` : `, पूरा पैसा ${mode} दिया`);
    if (kind === 'खर्च') return `${amt} ${d.scope === 'घर' ? 'घर का' : 'दुकान का'} खर्च${d.what ? ' (' + d.what + ')' : ''}, ${mode}`;
    return amt;
  }

  // What is still missing, in the order an old person would answer it.
  function tidy(d) {
    if (d.kind === 'माल खरीद') { if (d.paid != null && d.amount != null && d.paid <= d.amount) d.due = d.amount - d.paid; else delete d.due; }
    else { delete d.paid; delete d.due; }
    if (d.kind === 'उधार बिक्री') d.mode = 'उधार';
    else if (d.mode === 'उधार') delete d.mode;
    if (d.kind && !d.kind.endsWith('?') && d.kind !== 'उधार बिक्री' && !d.mode) d.mode = 'नकद';
    return d;
  }
  function known(d) {
    const parts = [];
    if (d.party) parts.push(d.party);
    if (d.amount != null) parts.push(rs(d.amount));
    if (d.item) parts.push(d.item);
    return parts.length ? 'समझ गया: ' + parts.join(', ') + '। ' : '';
  }
  const MAXP = 1e9; // 1 crore rupees in paise - anything above is a mishearing
  // Checks the whole draft before reading back and again before saving.
  function problem(d) {
    if (!d.kind || !Object.keys(KINDS).includes(d.kind)) return { gap: 'kind', say: ASK.kind(d) };
    if (!Number.isInteger(d.amount) || d.amount <= 0 || d.amount > MAXP) return { gap: 'amount', say: 'कितने का?' };
    if (['उधार बिक्री', 'उधार वापसी'].includes(d.kind) && !d.party) return { gap: 'party', say: ASK.party(d) };
    if (d.kind === 'माल खरीद' && d.paid != null) {
      if (!Number.isInteger(d.paid) || d.paid < 0 || d.paid > d.amount) return { gap: 'amount', say: 'दिया हुआ पैसा कुल बिल से ज़्यादा है। माल कुल कितने का था?' };
    }
    if (d.mode && !['नकद', 'फ़ोनपे', 'उधार'].includes(d.mode)) delete d.mode;
    if (d.scope && !['दुकान', 'घर'].includes(d.scope)) delete d.scope;
    return null;
  }
  function nextGap(d) {
    if (!d.kind || d.kind.endsWith('?')) return 'kind';
    if (d.amount == null) return 'amount';
    if (['उधार बिक्री', 'उधार वापसी'].includes(d.kind) && !d.party) return 'party';
    if (d.kind === 'माल खरीद' && d.paid != null && d.due != null && d.paid + d.due !== d.amount) return 'amount';
    if (d.kind === 'माल खरीद' && d.paid != null && d.paid > d.amount) return 'amount';
    return null;
  }
  const ASK = {
    kind: d => d.kind === 'उधार वापसी?' ? `${d.party ? d.party + ' ने' : 'उन्होंने'} पैसा दिया - उधार का पैसा था, या अभी सामान लिया?` :
               d.kind === 'माल खरीद?' ? `${d.party ? d.party + ' को' : 'उनको'} पैसा दिया - माल का पैसा था, या कोई खर्चा?` :
               'क्या हुआ? सामान बेचा, उधार दिया, उधार का पैसा आया, माल लिया, या खर्चा?',
    amount: d => d.kind === 'माल खरीद' && d.paid != null ? 'हिसाब नहीं मिल रहा। माल कुल कितने का था?' : 'कितने का?',
    party: d => d.kind === 'उधार वापसी' ? 'किसने दिया? नाम?' : 'किसको दिया? नाम?',
  };
  const CHOICES = { kind: Object.values(KINDS), mode: ['💵 नगद', '📱 फ़ोन से'], fix: ['💰 पैसा', '👤 नाम', '❓ क्या हुआ', '💵 नगद / 📱 फ़ोन'] };
  const YESNO = ['✅ हाँ', '❌ नहीं'];

  function fillAnswer(d, gap, text, slots) {
    const n = P.norm(text);
    if (gap === 'kind') {
      if (d.kind === 'उधार वापसी?') d.kind = has(n, ['खरीद', 'सामान', 'बिक्री', 'बेचा']) ? 'बिक्री' : has(n, W.back.concat(W.yes, ['उधार'])) ? 'उधार वापसी' : d.kind;
      else if (d.kind === 'माल खरीद?') d.kind = has(n, W.expense) ? 'खर्च' : has(n, ['माल', 'सामान', 'सप्लायर', 'एजेंसी']) || has(n, W.yes) ? 'माल खरीद' : d.kind;
      else if (slots.kind) d.kind = slots.kind.replace('?', '');
      else if (has(n, ['खर्च', 'खर्चा'])) d.kind = 'खर्च';
    } else if (gap === 'amount' && slots.amount != null) {
      d.amount = slots.amount; if (d.kind === 'माल खरीद' && d.paid != null && d.due != null && d.paid + d.due !== d.amount) { d.due = d.amount - d.paid; }
    } else if (gap === 'party') {
      d.party = slots.party || bareName(text) || d.party;
    }
    // Anything else they said in the same breath also counts.
    for (const k of ['amount', 'item', 'mode', 'scope', 'paid', 'due']) if (d[k] == null && slots[k] != null) d[k] = slots[k];
    if (!d.party && slots.party) d.party = slots.party;
    if (!d.kind && slots.kind) d.kind = slots.kind;
  }

  // ai (optional): slots from the AI helper for the same utterance. AI fills/overrides understanding,
  // but nothing is ever saved without the shopkeeper's clear "हाँ".
  function fromAi(ai) {
    if (!ai) return null;
    const s = {};
    if (ai.kind) s.kind = ai.kind === 'याद दिलाना' ? null : ai.kind;
    if (typeof ai.amount_rupees === 'number' && ai.amount_rupees > 0) s.amount = Math.round(ai.amount_rupees * 100);
    if (typeof ai.paid_rupees === 'number' && ai.paid_rupees >= 0) s.paid = Math.round(ai.paid_rupees * 100);
    if (ai.party) s.party = String(ai.party).trim().slice(0, 40);
    if (ai.item) s.item = String(ai.item).trim().slice(0, 30);
    if (ai.mode) s.mode = ai.mode;
    if (ai.scope) s.scope = ai.scope;
    if (ai.scope === 'घर' && !s.kind) s.kind = 'खर्च';
    for (const k of Object.keys(s)) if (s[k] == null) delete s[k];
    return { slots: s, reply: ai.reply || 'none' };
  }

  function step(state, alts, ai) {
    const st = state ? JSON.parse(JSON.stringify(state)) : { draft: {}, phase: 'collect', gap: null, misses: 0 };
    const pick = bestOf(alts && alts.length ? alts : [{ t: '' }]);
    const text = pick.text;
    let n = P.norm(text);
    let slots = pick.slots;
    const A = fromAi(ai);
    if (A) {
      // AI only helps UNDERSTAND. Save and cancel are decided on the phone from his own clear words.
      slots = { ...slots, ...A.slots };
      if (st.phase === 'confirm' && A.reply === 'no' && !hasWord(n, W.no)) n += ' नहीं';
    }
    const d = st.draft;

    if (hasWord(n, W.cancel)) return { state: null, say: 'ठीक है, कुछ नहीं लिखा।', cancelled: true };

    if (slots.partyGuess && st.phase !== 'collect') { slots = { ...slots }; delete slots.partyGuess; }
    if (st.phase === 'confirm') {
      const yes = clearYes(n);
      const no = hasWord(n, W.no);
      if (yes) {
        tidy(d);
        const bad = problem(d);
        if (bad) { st.phase = 'collect'; st.gap = bad.gap; return { state: st, say: bad.say, listen: true, choices: CHOICES[bad.gap] || null }; }
        let changed = false;
        if (d.party && !mem.names.includes(d.party)) { mem.names.push(d.party); mem.names = mem.names.slice(-300); changed = true; }
        if (st.teach && st.teach.kind === d.kind) { // learn only what he confirmed, never the person's name
          const nameParts = String(d.party || '').split(' ');
          for (const w of st.teach.words) if (!nameParts.some(p => near(p, w)) && !knownName(w)) { mem.words[w] = d.kind; changed = true; }
        }
        if (changed) persist();
        return { state: null, say: 'ठीक है, लिख लिया।', saved: JSON.parse(JSON.stringify(d)) };
      }
      if (no || Object.keys(slots).length) {
        // "नहीं, 600 था" / "नहीं, श्यामू" / "फ़ोनपे से था" -> fix just that part
        let changed = false;
        if (slots.amount != null && slots.amount !== d.amount) { d.amount = slots.amount; changed = true; }
        const nm = slots.party || (no ? null : null);
        if (nm && nm !== d.party) { d.party = nm; changed = true; }
        if (slots.mode && slots.mode !== d.mode) { d.mode = slots.mode; changed = true; }
        if (slots.kind && !slots.kind.endsWith('?') && slots.kind !== d.kind) { d.kind = slots.kind; changed = true; }
        if (slots.item && slots.item !== d.item) { d.item = slots.item; changed = true; }
        if (!changed && no) {
          const w = words(text).filter(x => !W.no.includes(x) && !isFiller(x));
          if (w.length && w.length <= 2 && d.party) { d.party = w.join(' '); changed = true; }
        }
        if (!changed && !no) { return { state: st, say: 'जी, ' + summary(d) + '। लिख दूँ?', listen: true, choices: YESNO }; }
        if (changed) {
          tidy(d);
          const g = nextGap(d);
          if (g) { st.phase = 'collect'; st.gap = g; return { state: st, say: ASK[g](d), listen: true, choices: CHOICES[g] || null }; }
        }
        if (changed) { st.phase = 'confirm'; tidy(d); return { state: st, say: 'अच्छा, ' + summary(d) + '। अब ठीक?', listen: true, choices: YESNO }; }
        st.phase = 'fix';
        return { state: st, say: 'क्या गलत है? पैसा, नाम, या कुछ और? सही वाला बोल दो।', listen: true, choices: CHOICES.fix };
      }
      st.misses++;
      return { state: st, say: summary(d) + '। ठीक है तो "हाँ" बोलो, नहीं तो "नहीं"।', listen: true, choices: YESNO };
    }

    if (st.phase === 'fix') {
      if (has(n, ['रकम', 'पैसा', 'रुपये'])) { delete d.amount; st.gap = 'amount'; st.phase = 'collect'; return { state: st, say: 'कितने का था?', listen: true }; }
      if (has(n, ['नाम'])) { delete d.party; st.gap = 'party'; st.phase = 'collect'; return { state: st, say: 'नाम क्या है?', listen: true }; }
      if (has(n, ['किस बात', 'काम', 'तरह', 'क्या हुआ'])) { delete d.kind; st.gap = 'kind'; st.phase = 'collect'; return { state: st, say: ASK.kind(d), listen: true, choices: CHOICES.kind }; }
      if (has(n, ['नकद', 'नगद', 'फ़ोनपे', 'फोनपे', 'फ़ोन', 'फोन', 'उधार'])) { d.mode = has(n, W.upi.concat(['फ़ोन', 'फोन'])) ? 'फ़ोनपे' : has(n, W.credit) ? 'उधार' : 'नकद'; if (d.mode === 'उधार' && d.kind === 'बिक्री') d.kind = 'उधार बिक्री'; st.phase = 'confirm'; return { state: st, say: 'अच्छा, ' + summary(d) + '। अब ठीक?', listen: true, choices: YESNO }; }
      // they just said the right value directly
      st.phase = 'confirm';
      return step(st, alts);
    }

    // collect
    if (!slots.party && slots.partyGuess) slots = { ...slots, party: slots.partyGuess };
    delete slots.partyGuess;
    const before = JSON.stringify(d);
    if (st.gap) fillAnswer(d, st.gap, text, slots);
    else Object.assign(d, slots);
    const learned = JSON.stringify(d) !== before;
    if (!learned) st.misses++; else st.misses = 0;

    const gap = nextGap(d);
    if (!d.kind || String(d.kind).endsWith('?')) {
      const unk = words(text).filter(w => w.length >= 2 && !isFiller(w) && w !== d.party && !mem.names.includes(w) && !/^\d/.test(w));
      st.unknown = (st.unknown || []).concat(unk).slice(-6);
    }
    if (gap) {
      st.gap = gap;
      const soft = (st.misses >= 2 ? 'कोई बात नहीं। ' : '') + (learned ? known(d) : '');
      const tap = st.misses >= 2 || gap === 'kind';
      return { state: st, say: soft + ASK[gap](d), listen: true, choices: tap && CHOICES[gap] ? CHOICES[gap] : null, keypad: gap === 'amount' && st.misses >= 2 };
    }
    st.gap = null; st.phase = 'confirm'; tidy(d);
    return { state: st, say: summary(d) + '। ठीक?', listen: true, choices: YESNO };
  }

  // Taps on the big buttons go through the same engine as speech.
  function tap(state, label) {
    const kindOf = Object.keys(KINDS).find(k => KINDS[k] === label);
    if (kindOf && state && state.unknown && state.unknown.length) state.teach = { words: state.unknown.slice(-3), kind: kindOf };
    const map = { '🛒 सामान बेचा': 'बिक्री हुई', '📒 उधार दिया': 'उधार दिया', '💰 उधार का पैसा आया': 'उधार वापस आया', '📦 माल लिया': 'माल खरीदा', '💸 खर्चा': 'खर्च',
                  '✅ हाँ': 'हाँ', '❌ नहीं': 'नहीं', '💰 पैसा': 'रकम', '👤 नाम': 'नाम', '❓ क्या हुआ': 'किस बात का', '💵 नगद / 📱 फ़ोन': 'नकद', '💵 नगद': 'नकद', '📱 फ़ोन से': 'फ़ोनपे' };
    return step(state, [{ t: map[label] || label, c: 1 }]);
  }

  const api = { step, tap, extract, summary, setMemory, memory: () => ({ words: { ...mem.words }, names: [...mem.names] }) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KhataDialog = api;
})(this);
