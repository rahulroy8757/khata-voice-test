// Dukan Khata - conversation engine. Keeps whatever it understood, asks ONLY for what is missing,
// repeats back in simple words, and saves only after a clear "हाँ". Never restarts from zero.
// step(state, alternatives[]) -> { state, say, choices, listen, saved, cancelled }
(function (root) {
  'use strict';
  const P = root.KhataParser || (typeof require !== 'undefined' ? require('./parser.js') : null);

  const W = {
    sale: ['बिका', 'बिकी', 'बिके', 'बिक', 'बिक्री', 'बेचा', 'बेची', 'बेचे', 'बेच', 'बेचो', 'बेचें', 'सेल', 'becha', 'bika', 'sale'],
    credit: ['उधार', 'उधारी', 'उधर दिया', 'खाते में', 'बाद में देगा', 'बाद में देंगे', 'udhar', 'udhaar'],
    back: ['वापस', 'लौटा', 'लौटाया', 'लौटाए', 'चुकाया', 'चुका', 'जमा', 'बकाया दिया', 'उधार दिया वापस', 'वसूल'],
    buy: ['माल आया', 'सामान आया', 'माल लिया', 'खरीदा', 'खरीद', 'मंगाया', 'एजेंसी', 'सप्लायर', 'होलसेल'],
    expense: ['खर्च', 'खर्चा', 'बिल', 'किराया', 'बिजली', 'मजदूरी', 'मज़दूरी', 'भाड़ा', 'पन्नी', 'चाय पानी'],
    home: ['घर', 'अपने लिए', 'बच्चों', 'बच्चे', 'सब्जी', 'सब्ज़ी', 'राशन', 'फीस', 'शादी', 'न्योता'],
    payOut: ['को दिया', 'को दिए', 'को दे दिया', 'को भेजा', 'को चुकाया'],
    cash: ['नकद', 'नगद', 'नगत', 'नक़द', 'कैश', 'केश', 'हाथ में', 'हाथो हाथ', 'cash', 'nakad', 'nagad'],
    upi: ['फोनपे', 'फ़ोनपे', 'फोन पे', 'फ़ोन पे', 'पेटीएम', 'गूगल पे', 'यूपीआई', 'upi', 'ऑनलाइन', 'online', 'qr', 'क्यूआर', 'स्कैन', 'मोबाइल से'],
    yes: ['हाँ', 'हां', 'हा', 'हम्म', 'हूं', 'सही', 'ठीक', 'जी', 'बिल्कुल', 'ओके', 'ok', 'okay', 'yes', 'haan', 'han', 'लिख लो', 'लिखो', 'कर दो'],
    no: ['नहीं', 'नही', 'ना', 'गलत', 'नो', 'no', 'nahi', 'मत'],
    cancel: ['छोड़ो', 'छोड़ दो', 'रहने दो', 'कैंसल', 'cancel', 'बंद करो', 'हटाओ सब'],
  };
  const KINDS = {
    'बिक्री': 'बिक्री (नकद या फ़ोनपे)',
    'उधार बिक्री': 'उधार दिया',
    'उधार वापसी': 'उधार वापस आया',
    'माल खरीद': 'माल खरीदा',
    'खर्च': 'खर्च',
  };
  const ITEMS = ['आटा', 'चावल', 'दाल', 'चीनी', 'तेल', 'नमक', 'साबुन', 'शैंपू', 'शहद', 'च्यवनप्राश', 'बिस्कुट', 'चायपत्ती', 'चाय पत्ती', 'सर्फ', 'मंजन', 'दवा', 'दवाई', 'गोली', 'चूर्ण', 'घी', 'मसाला', 'हल्दी', 'सत्तू', 'सामान', 'माल'];
  const NOT_NAME = new Set(['आज', 'अभी', 'माल', 'सामान', 'पैसा', 'पैसे', 'रु', 'रुपये', 'का', 'की', 'के', 'ने', 'को', 'से', 'में', 'है', 'था', 'हैं', 'ग्राहक', 'मैंने', 'हमने', 'उससे', 'उसने', 'उसको', 'वो', 'वह', 'एक', 'दो', 'और', 'भी', 'तो', 'जी', 'हाँ', 'हां', 'नहीं', 'ना', 'उम्म', 'हम्म', 'अरे', 'अच्छा', 'सुनो', 'भाई', 'बोलो', 'लिखो', 'हुआ', 'हुई', 'गया', 'गई', 'था', 'थी', 'वाला', 'वाली', 'कुल', 'टोटल', 'दिया', 'दिए', 'लिया', 'आया', 'बेचा', 'उधार', 'नकद', 'नगद', 'कैश', 'घर', 'दुकान']);

  const has = (t, list) => list.some(k => t.includes(k));
  const words = t => P.norm(t).split(' ').filter(Boolean);
  const isFiller = w => NOT_NAME.has(w) || /^\d/.test(w) || ITEMS.includes(w) || Object.values(W).some(l => l.includes(w));

  function nameNear(t) {
    const w = words(t);
    for (const m of ['को', 'ने', 'से', 'में', 'का', 'की', 'पर']) {
      const k = w.indexOf(m);
      if (k > 0 && !isFiller(w[k - 1])) {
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
    if (has(n, W.upi)) s.mode = 'फ़ोनपे';
    else if (has(n, W.cash)) s.mode = 'नकद';
    else if (s.kind === 'उधार बिक्री') s.mode = 'उधार';
    const item = ITEMS.filter(x => x !== 'सामान' && x !== 'माल').find(x => n.includes(x));
    if (item) s.item = item;
    const name = nameNear(n);
    if (name) s.party = name;
    else {
      const rest = words(t).filter(x => !isFiller(x));
      if (!Object.keys(s).length) { if (rest.length && rest.length <= 2 && words(t).length <= 2) s.party = rest.join(' '); }
      else if ((s.amount != null || s.kind) && rest.length >= 1 && rest.length <= 2) s.party = rest.join(' ');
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
    const mode = d.mode === 'फ़ोनपे' ? 'फ़ोनपे से' : 'नकद';
    if (kind === 'बिक्री') return `${d.party ? d.party + ' को ' : ''}${amt}${it || ' का सामान'} बेचा, ${mode}`;
    if (kind === 'उधार बिक्री') return `${d.party} को ${amt}${it || ' का सामान'} उधार दिया`;
    if (kind === 'उधार वापसी') return `${d.party} ने ${amt} उधार के वापस दिए, ${mode}`;
    if (kind === 'माल खरीद') return `${d.party ? d.party + ' से ' : ''}${amt} का माल खरीदा` + (d.paid != null ? `, ${rs(d.paid)} दिए, ${rs(d.due ?? (d.amount - d.paid))} बाकी` : `, पूरा पैसा ${mode} दिया`);
    if (kind === 'खर्च') return `${amt} ${d.scope === 'घर' ? 'घर का' : 'दुकान का'} खर्च${d.what ? ' (' + d.what + ')' : ''}, ${mode}`;
    return amt;
  }

  // What is still missing, in the order an old person would answer it.
  function tidy(d) {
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
  function nextGap(d) {
    if (!d.kind || d.kind.endsWith('?')) return 'kind';
    if (d.amount == null) return 'amount';
    if (['उधार बिक्री', 'उधार वापसी'].includes(d.kind) && !d.party) return 'party';
    if (d.kind === 'माल खरीद' && d.paid != null && d.due != null && d.paid + d.due !== d.amount) return 'amount';
    return null;
  }
  const ASK = {
    kind: d => d.kind === 'उधार वापसी?' ? `${d.party ? d.party + ' ने' : 'उन्होंने'} पैसा दिया - यह उधार वापस आया, या अभी सामान खरीदा?` :
               d.kind === 'माल खरीद?' ? `${d.party ? d.party + ' को' : 'उनको'} पैसा दिया - माल का पैसा था, या कोई खर्च?` :
               'किस बात का? बिक्री हुई, उधार दिया, उधार वापस आया, माल खरीदा, या खर्च?',
    amount: d => d.kind === 'माल खरीद' && d.paid != null ? 'जोड़ मेल नहीं खा रहा। माल कुल कितने का था?' : 'कितने रुपये?',
    party: d => d.kind === 'उधार वापसी' ? 'किसने पैसा दिया? नाम बोलिए।' : 'किसको उधार दिया? नाम बोलिए।',
  };
  const CHOICES = { kind: Object.values(KINDS), mode: ['नकद', 'फ़ोनपे'], fix: ['रकम', 'नाम', 'किस बात का', 'नकद/फ़ोनपे'] };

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

  function step(state, alts) {
    const st = state ? JSON.parse(JSON.stringify(state)) : { draft: {}, phase: 'collect', gap: null, misses: 0 };
    const pick = bestOf(alts && alts.length ? alts : [{ t: '' }]);
    const text = pick.text, n = P.norm(text), slots = pick.slots;
    const d = st.draft;

    if (has(n, W.cancel)) return { state: null, say: 'ठीक है, कुछ नहीं लिखा।', cancelled: true };

    if (st.phase === 'confirm') {
      const yes = has(n, W.yes) && !has(n, W.no);
      const no = has(n, W.no);
      if (yes && !Object.keys(slots).some(k => k === 'amount' || k === 'party')) {
        tidy(d);
        return { state: null, say: 'ठीक है, लिख लिया। ' + summary(d) + '।', saved: { ...d } };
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
        if (!changed && !no) { return { state: st, say: 'जी, ' + summary(d) + '। लिख दूँ?', listen: true, choices: ['हाँ, सही है', 'नहीं'] }; }
        if (changed) { st.phase = 'confirm'; tidy(d); return { state: st, say: 'अच्छा, ' + summary(d) + '। अब सही है?', listen: true, choices: ['हाँ, सही है', 'नहीं'] }; }
        st.phase = 'fix';
        return { state: st, say: 'क्या गलत है? रकम, नाम, या नकद-उधार? सिर्फ़ सही वाला बोल दीजिए।', listen: true, choices: CHOICES.fix };
      }
      st.misses++;
      return { state: st, say: summary(d) + '। सही है तो "हाँ" बोलिए, नहीं तो "नहीं"।', listen: true, choices: ['हाँ, सही है', 'नहीं'] };
    }

    if (st.phase === 'fix') {
      if (has(n, ['रकम', 'पैसा', 'रुपये'])) { delete d.amount; st.gap = 'amount'; st.phase = 'collect'; return { state: st, say: 'सही रकम बोलिए।', listen: true }; }
      if (has(n, ['नाम'])) { delete d.party; st.gap = 'party'; st.phase = 'collect'; return { state: st, say: 'सही नाम बोलिए।', listen: true }; }
      if (has(n, ['किस बात', 'काम', 'तरह'])) { delete d.kind; st.gap = 'kind'; st.phase = 'collect'; return { state: st, say: ASK.kind(d), listen: true, choices: CHOICES.kind }; }
      if (has(n, ['नकद', 'नगद', 'फ़ोनपे', 'फोनपे', 'उधार'])) { d.mode = has(n, W.upi) ? 'फ़ोनपे' : has(n, W.credit) ? 'उधार' : 'नकद'; if (d.mode === 'उधार' && d.kind === 'बिक्री') d.kind = 'उधार बिक्री'; st.phase = 'confirm'; return { state: st, say: 'अच्छा, ' + summary(d) + '। अब सही है?', listen: true, choices: ['हाँ, सही है', 'नहीं'] }; }
      // they just said the right value directly
      st.phase = 'confirm';
      return step(st, alts);
    }

    // collect
    const before = JSON.stringify(d);
    if (st.gap) fillAnswer(d, st.gap, text, slots);
    else Object.assign(d, slots);
    const learned = JSON.stringify(d) !== before;
    if (!learned) st.misses++; else st.misses = 0;

    const gap = nextGap(d);
    if (gap) {
      st.gap = gap;
      const soft = (st.misses >= 2 ? 'कोई बात नहीं। ' : '') + (learned ? known(d) : '');
      const tap = st.misses >= 2 || gap === 'kind';
      return { state: st, say: soft + ASK[gap](d), listen: true, choices: tap && CHOICES[gap] ? CHOICES[gap] : null, keypad: gap === 'amount' && st.misses >= 2 };
    }
    st.gap = null; st.phase = 'confirm'; tidy(d);
    return { state: st, say: summary(d) + '। सही है?', listen: true, choices: ['हाँ, सही है', 'नहीं'] };
  }

  // Taps on the big buttons go through the same engine as speech.
  function tap(state, label) {
    const map = { 'बिक्री (नकद या फ़ोनपे)': 'बिक्री हुई', 'उधार दिया': 'उधार दिया', 'उधार वापस आया': 'उधार वापस आया', 'माल खरीदा': 'माल खरीदा', 'खर्च': 'खर्च',
                  'हाँ, सही है': 'हाँ', 'नहीं': 'नहीं', 'रकम': 'रकम', 'नाम': 'नाम', 'किस बात का': 'किस बात का', 'नकद/फ़ोनपे': 'नकद', 'नकद': 'नकद', 'फ़ोनपे': 'फ़ोनपे' };
    return step(state, [{ t: map[label] || label, c: 1 }]);
  }

  const api = { step, tap, extract, summary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KhataDialog = api;
})(this);
