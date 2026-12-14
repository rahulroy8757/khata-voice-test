// Dukan Khata P0 - Hindi shop sentence parser (rules only, runs on the phone).
// Output: { kind, amountPaise, party, mode, scope, ask, say } ; never guesses when unsure -> ask.
(function (root) {
  'use strict';

  const DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
  const UNITS = {
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
    'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'पन्द्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19,
    'बीस': 20, 'पच्चीस': 25, 'तीस': 30, 'पैंतीस': 35, 'चालीस': 40, 'पैंतालीस': 45, 'पचास': 50, 'पचपन': 55, 'साठ': 60, 'सत्तर': 70, 'पचहत्तर': 75, 'अस्सी': 80, 'नब्बे': 90,
  };
  const MULT = { 'सौ': 100, 'हजार': 1000, 'हज़ार': 1000, 'लाख': 100000 };
  const FRACT = { 'डेढ़': 1.5, 'डेढ': 1.5, 'ढाई': 2.5 };

  function norm(t) {
    return String(t || '')
      .replace(/[०-९]/g, d => DIGITS[d])
      .replace(/₹\s*(\d)/g, '$1')
      .replace(/(\d),(\d)/g, '$1$2')
      .replace(/(\d)\s*(रुपये|रुपए|रूपए|रूपये|रुपया|रु\.?|rs\.?)/gi, '$1 रु')
      .replace(/(रुपये|रुपए|रूपए|रूपये|रुपया)/g, ' रु ')
      .replace(/[।,!?]/g, ' ')
      .replace(/\.(?!\d)/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  const AMBIG = new Set(['दो', 'एक']); // also verbs/articles: only a number when followed by सौ/हजार/रु
  function readNumber(w, i) {
    let j = i, pre = 0, base = null;
    if (w[j] === 'साढ़े' || w[j] === 'साढे') { pre = 0.5; j++; }
    else if (w[j] === 'सवा') { pre = 0.25; j++; }
    else if (w[j] === 'पौने') { pre = -0.25; j++; }
    const tok = w[j];
    const nextIsUnit = k => k < w.length && (MULT[w[k]] !== undefined || w[k] === 'रु');
    if (tok !== undefined && /^\d+(\.\d+)?$/.test(tok)) { base = parseFloat(tok); j++; }
    else if (tok !== undefined && UNITS[tok] !== undefined && (!AMBIG.has(tok) || pre || nextIsUnit(j + 1))) { base = UNITS[tok]; j++; }
    else if (tok !== undefined && FRACT[tok] !== undefined) { base = FRACT[tok]; j++; }
    else if (pre && tok !== undefined && MULT[tok] !== undefined) { base = 1; }
    else return null;
    base += pre;
    let total = 0, cur = base;
    while (j < w.length && MULT[w[j]] !== undefined) {
      const m = MULT[w[j]]; j++;
      if (m >= 1000) { total += cur * m; cur = 0; } else { cur *= m; }
      const nt = w[j];
      const isNum = nt !== undefined && (/^\d+$/.test(nt) || (UNITS[nt] !== undefined && !AMBIG.has(nt)) || FRACT[nt] !== undefined);
      if (!isNum) continue;
      const v = /^\d+$/.test(nt) ? parseInt(nt, 10) : (UNITS[nt] ?? FRACT[nt]);
      if (j + 1 < w.length && MULT[w[j + 1]] !== undefined) { total += cur; cur = v; j++; }
      else { cur += v; j++; break; }
    }
    total += cur;
    return { paise: Math.round(total * 100), next: j };
  }

  // Every amount in the sentence (digits and Hindi number words), in order, as integer paise.
  function amounts(text) {
    const w = norm(text).split(' ');
    const out = [];
    for (let i = 0; i < w.length;) {
      const n = readNumber(w, i);
      if (n) { out.push(n.paise); i = n.next; } else i++;
    }
    return out;
  }

  const has = (t, list) => list.some(k => t.includes(k));
  const GHAR = ['घर', 'अपने लिए', 'अपना', 'बच्चों', 'बच्चे', 'सब्जी', 'सब्ज़ी', 'राशन', 'फीस', 'शादी', 'न्योता', 'नेवता', 'दवाई अपने'];
  const DUKAN_EXP = ['बिजली', 'किराया', 'किराए', 'मजदूरी', 'मज़दूरी', 'लड़के को', 'भाड़ा', 'भाड़ा', 'पैकिंग', 'पन्नी', 'बिल', 'चाय पानी', 'खर्च', 'खर्चा'];
  const UPI = ['फोनपे', 'फ़ोनपे', 'फोन पे', 'पेटीएम', 'गूगल पे', 'गूगलपे', 'यूपीआई', 'upi', 'ऑनलाइन', 'online', 'phonepe', 'paytm', 'qr', 'क्यूआर'];
  const ITEMS = ['आटा', 'चावल', 'दाल', 'चीनी', 'तेल', 'नमक', 'साबुन', 'शैंपू', 'शहद', 'च्यवनप्राश', 'बिस्कुट', 'चायपत्ती', 'चाय पत्ती', 'सर्फ', 'मंजन', 'दवा', 'दवाई', 'गोली', 'चूर्ण', 'तेल की शीशी', 'घी', 'मसाला', 'हल्दी', 'सत्तू'];
  const SALE = ['बिका', 'बिकी', 'बिके', 'बिक्री', 'बेचा', 'बेची', 'बेचे', 'बेच दिया'];
  const UNDO = ['पिछला गलत', 'पिछली गलत', 'गलत हो गया', 'हटाओ', 'हटा दो', 'कैंसल', 'रद्द'];
  const ASK = ['कितना बाकी', 'कितना बकाया', 'कितना बिका', 'कितनी बिक्री', 'हिसाब', 'कितना देना', 'कितना लेना', 'कितना खर्च'];

  // Word just before a marker like "को" / "ने" / "से" = party name (1-2 words, never a number or common word).
  const STOP = new Set(['आज', 'अभी', 'माल', 'सामान', 'पैसा', 'पैसे', 'रुपये', 'का', 'की', 'के', 'ने', 'को', 'से', 'ग्राहक', 'मैंने', 'हमने', 'उससे', 'उसने', 'नगद', 'नकद', 'कैश', 'है', 'में']);
  function partyBefore(text, marker) {
    const w = norm(text).split(' ');
    const k = w.indexOf(marker);
    if (k <= 0) return null;
    const name = [];
    for (let i = k - 1; i >= 0 && name.length < 2; i--) {
      if (STOP.has(w[i]) || /^\d/.test(w[i]) || UNITS[w[i]] !== undefined || MULT[w[i]] !== undefined) break;
      name.unshift(w[i]);
    }
    return name.length ? name.join(' ') : null;
  }

  const r = n => (n / 100).toLocaleString('hi-IN');

  function parse(text) {
    const t = norm(text);
    const a = amounts(text);
    const mode = has(t, UPI) ? 'UPI' : 'नकद';
    const item = ITEMS.find(x => t.includes(x)) || null;
    const res = { text: t, kind: null, amountPaise: a[0] ?? null, party: null, mode, item, scope: null, ask: null, say: null };

    if (has(t, UNDO)) { res.kind = 'सुधार'; res.say = 'पिछली एंट्री हटानी है? हाँ या ना बोलिए।'; return res; }
    if (has(t, ASK)) { res.kind = 'सवाल'; res.party = partyBefore(t, 'पर') || partyBefore(t, 'का') || partyBefore(t, 'को'); res.say = 'हिसाब वाला जवाब अगले वर्ज़न में मिलेगा। अभी सिर्फ़ टेस्ट है।'; return res; }
    const WHEN = ['कल', 'परसों', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'बृहस्पतिवार', 'शुक्रवार', 'शनिवार', 'रविवार', 'बजे', 'तारीख', 'हर महीने', 'सुबह', 'शाम'];
    if (has(t, ['याद दिला', 'याद दिलाना', 'याद करा']) || (has(t, WHEN) && has(t, ['है', 'जाना', 'देना', 'लेना', 'माँगना', 'मांगना', 'करना']) && !has(t, ['बिका', 'बिक्री', 'आया', 'निकाला']))) {
      res.kind = 'याद दिलाना'; res.scope = has(t, GHAR) ? 'घर' : 'दुकान';
      res.say = `याद दिलाने का काम: "${String(text).trim()}"। सही है? (अगले वर्ज़न में समय पर घंटी बजेगी)`;
      return res;
    }
    if (!a.length) { res.ask = 'रकम समझ नहीं आई। कितने रुपये? फिर से बोलिए।'; return res; }

    if (has(t, SALE)) {
      // A sale stays a sale even when the customer "gave" money: "रामू ने 500 दिया, आटा बेचा, नगद"
      res.scope = 'दुकान';
      res.party = partyBefore(t, 'को') || partyBefore(t, 'ने') || partyBefore(t, 'में');
      if (t.includes('उधार')) { res.kind = 'उधार बिक्री'; res.mode = 'उधार'; if (!res.party) res.ask = 'किस ग्राहक को उधार? नाम बोलिए।'; }
      else res.kind = 'बिक्री';
    } else if (t.includes('उधार') && t.includes('को')) {
      res.kind = 'उधार बिक्री'; res.party = partyBefore(t, 'को'); res.mode = 'उधार'; res.scope = 'दुकान';
    } else if (t.includes('ने') && has(t, ['दिया', 'दिए', 'दी', 'जमा', 'लौटाया', 'चुकाया'])) {
      res.kind = 'उधार वापसी'; res.party = partyBefore(t, 'ने'); res.scope = 'दुकान';
    } else if (has(t, ['माल आया', 'सामान आया', 'माल लिया', 'माल खरीदा', 'खरीदा'])) {
      res.kind = 'माल खरीद'; res.party = partyBefore(t, 'से'); res.scope = 'दुकान';
      if (a.length >= 2) {
        res.paidPaise = a[1];
        res.duePaise = a.length >= 3 ? a[2] : a[0] - a[1];
        if (a.length >= 3 && a[1] + a[2] !== a[0]) { res.ask = `जोड़ मेल नहीं खाता: ${r(a[0])} में ${r(a[1])} दिया और ${r(a[2])} बाकी। सही रकम फिर से बोलिए।`; return res; }
      } else { res.ask = 'कितना पैसा दिया? पूरा दिया या कुछ बाकी है?'; }
    } else if (has(t, ['बिका', 'बिकी', 'बिक्री', 'बेचा', 'बिके'])) {
      res.kind = 'बिक्री'; res.scope = 'दुकान';
    } else if (has(t, GHAR) && has(t, ['निकाला', 'निकाले', 'लिया', 'ले गए', 'ले गया', 'दिया', 'खर्च', 'दिए'])) {
      res.kind = has(t, ['माल', 'डिब्बा', 'शीशी', 'पैकेट', 'शहद', 'च्यवनप्राश']) ? 'दुकान का माल घर' : 'घर का पैसा/खर्च';
      res.scope = 'घर';
    } else if (t.includes('को') && has(t, ['दिया', 'दिए', 'चुकाया', 'भेजा'])) {
      res.party = partyBefore(t, 'को');
      if (has(t, GHAR)) { res.kind = 'घर का पैसा/खर्च'; res.scope = 'घर'; }
      else if (has(t, DUKAN_EXP)) { res.kind = 'दुकान खर्च'; res.scope = 'दुकान'; }
      else { res.kind = 'सप्लायर को भुगतान'; res.scope = 'दुकान'; res.ask = res.party ? null : 'किसको दिया? नाम बोलिए।'; }
    } else if (has(t, DUKAN_EXP) || has(t, GHAR)) {
      if (has(t, GHAR)) { res.kind = 'घर का पैसा/खर्च'; res.scope = 'घर'; }
      else { res.kind = 'दुकान खर्च'; res.scope = 'दुकान'; }
    } else if (has(t, ['आया', 'आए', 'मिला', 'मिले'])) {
      res.kind = null; res.ask = 'यह पैसा किस बात का आया? बिक्री का या किसी का उधार वापस?';
      return res;
    } else {
      res.ask = 'समझ नहीं आया। बोलिए: किसको या किससे, कितना, और नकद, फ़ोनपे या उधार?';
      return res;
    }

    if (!res.scope) res.ask = res.ask || 'यह दुकान का है या घर का?';
    if (['उधार बिक्री', 'उधार वापसी'].includes(res.kind) && !res.party && !res.ask) res.ask = 'किस ग्राहक का? नाम बोलिए।';
    if (res.ask) return res;
    res.say = confirmText(res);
    return res;
  }

  function confirmText(x) {
    const amt = r(x.amountPaise) + ' रुपये';
    const sc = x.scope === 'घर' ? 'घर का' : 'दुकान का';
    switch (x.kind) {
      case 'उधार बिक्री': return `${x.party} को ${amt} का ${x.item || 'सामान'} उधार। सही है?`;
      case 'उधार वापसी': return `${x.party} ने ${amt} ${x.mode === 'UPI' ? 'फ़ोनपे से' : 'नकद'} लौटाए। सही है?`;
      case 'माल खरीद': return `${x.party ? x.party + ' से ' : ''}${amt} का माल आया, ${r(x.paidPaise)} दिए, ${r(x.duePaise)} बाकी। सही है?`;
      case 'बिक्री': return `${x.party ? x.party + ' को ' : ''}${amt} ${x.item ? 'का ' + x.item : 'की बिक्री'}${x.party || x.item ? ' बेचा' : ''}, ${x.mode === 'UPI' ? 'फ़ोनपे से' : 'नकद'}। सही है?`;
      case 'सप्लायर को भुगतान': return `${x.party} को ${amt} दिए। दुकान का भुगतान। सही है?`;
      case 'दुकान का माल घर': return `दुकान का ${amt} का माल घर गया। यह घर का खर्च लिखूँ? सही है?`;
      default: return `${amt}, ${sc} खर्च। सही है?`;
    }
  }

  const api = { parse, amounts, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KhataParser = api;
})(this);
