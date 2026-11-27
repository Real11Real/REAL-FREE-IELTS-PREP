/* REAL IELTS — procedural Listening generator.
 * Part 1 (form completion conversations), Part 2 (information monologues) and dictation drills.
 * Every script is generated deterministically from a seed, so exercise N is always identical.
 * Typical IELTS traps are built in: self-corrections, rejected options, spelled names, numbers. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const LG = (RI.lgen = {});

  const FN_F = ['Sarah', 'Emily', 'Hannah', 'Laura', 'Rachel', 'Sophie', 'Grace', 'Chloe', 'Olivia', 'Megan', 'Julia', 'Anna', 'Katie', 'Lucy', 'Helen', 'Diana', 'Maria', 'Priya', 'Aisha', 'Nina'];
  const FN_M = ['James', 'David', 'Tom', 'Michael', 'Daniel', 'Peter', 'Mark', 'Ben', 'Chris', 'Adam', 'Ryan', 'Paul', 'Sam', 'Oliver', 'Jack', 'Ravi', 'Omar', 'Lucas', 'Martin', 'Simon'];
  const SUR = ['Thornton', 'Ashworth', 'Fairbanks', 'Pemberton', 'Whitlock', 'Carrington', 'Hollis', 'Brennan', 'Kowalski', 'Ferreira', 'Lindqvist', 'Hargreaves', 'Delaney', 'Fenwick', 'Gallagher', 'Prescott', 'Rowntree', 'Sinclair', 'Tremaine', 'Wakefield', 'Yardley', 'Blackwood', 'Coldwell', 'Dunmore', 'Garnett', 'Hathaway', 'Merriman', 'Pelham', 'Radcliffe', 'Stanbury'];
  const STREET = ['Bramley', 'Fenton', 'Larch', 'Oakfield', 'Ashdown', 'Hartley', 'Selwyn', 'Corbett', 'Dalton', 'Wexford', 'Penrose', 'Calder', 'Lyndon', 'Grantham', 'Kestrel', 'Morton', 'Elgin', 'Burnham'];
  const STYPE = ['Road', 'Street', 'Avenue', 'Lane'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const HW = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

  // ---------- helpers ----------
  const L = (s, t, say) => (say ? { s, t, say } : { s, t });
  const gap = (label, ans, opts) => Object.assign({ type: 'gap', label, answer: Array.isArray(ans) ? ans : [ans], limit: 2, ev: Array.isArray(ans) ? ans[0] : ans }, opts || {});
  const speakChars = (s) => s.split(' ').map((g) => {
    const out = [];
    for (let i = 0; i < g.length; i++) {
      const c = g[i];
      const w = c === '0' ? 'oh' : c;
      if (g[i + 1] === c && g[i + 2] !== c) { out.push('double ' + w); i++; } else out.push(w);
    }
    return out.join(' ');
  }).join(', ');
  const phone = (r) => { const d = () => r.int(0, 9); const s = '07' + r.int(1, 9) + d() + d() + ' ' + d() + d() + d() + ' ' + d() + d() + d(); return { d: s, s: speakChars(s), a: [s, s.replace(/\s/g, '')] }; };
  const postcode = (r) => {
    const A = 'ABCDEFGHJKLMNPRSTWY';
    const s = A[r.int(0, A.length - 1)] + A[r.int(0, A.length - 1)] + r.int(1, 19) + ' ' + r.int(1, 9) + A[r.int(0, A.length - 1)] + A[r.int(0, A.length - 1)];
    return { d: s, s: speakChars(s), a: [s, s.replace(/\s/g, '')] };
  };
  const money = (n) => ({ d: '£' + n, s: n + ' pounds', a: [String(n), '£' + n, n + ' pounds'] });
  const date = (r, mIdx) => {
    const d = r.int(2, 28);
    const m = mIdx == null ? r.pick(MONTHS) : MONTHS[mIdx];
    const sfx = d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th';
    return { d: d + sfx + ' ' + m, s: 'the ' + d + sfx + ' of ' + m, a: [d + ' ' + m, m + ' ' + d], day: d, month: m };
  };
  const time = (h, m, pm) => {
    const mm = m < 10 ? '0' + m : String(m);
    const ap = pm ? 'pm' : 'am';
    const say = m === 0 ? HW[h] + " o'clock" : m === 30 ? 'half past ' + HW[h] : m === 15 ? 'quarter past ' + HW[h] : m === 45 ? 'quarter to ' + HW[(h % 12) + 1] : HW[h] + ' ' + U.numWord(m);
    const h24 = pm && h !== 12 ? h + 12 : h;
    const a = [h + '.' + mm, h + ':' + mm, h + '.' + mm + ' ' + ap, h + ':' + mm + ' ' + ap, h24 + ':' + mm];
    if (m === 0) a.push(h + ' ' + ap, h + ap, h + " o'clock");
    if (m === 30) a.push('half past ' + HW[h]);
    return { d: h + '.' + mm + ' ' + ap, s: say + (pm ? (h >= 6 && h < 12 ? ' in the evening' : ' in the afternoon') : ' in the morning'), a };
  };
  const spell = (w) => U.spellOut(w);
  const person = (r, g) => ({ first: r.pick(g === 'm' ? FN_M : FN_F), sur: r.pick(SUR) });
  const pair = (r) => { const g1 = r.chance(0.5) ? 'f' : 'm'; return [g1, g1 === 'f' ? 'm' : 'f']; };
  const FORM_INSTR = 'Complete the form below. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.';
  const NOTES_INSTR = 'Complete the notes below. Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.';

  // ======================================================================
  // PART 1 TEMPLATES
  // ======================================================================
  const P1 = [];

  // 1. Hotel booking
  P1.push(function hotel(r) {
    const [g1, g2] = pair(r);
    const recep = person(r, g1), guest = person(r, g2);
    const hotel = r.pick(['Harbour View', 'Lakeside', 'Grand Regency', 'Old Mill', 'Seacliff', 'Abbey Court']);
    const dt = date(r);
    const nights = r.int(2, 6);
    const room = r.pick(['double', 'twin', 'family']);
    const view = r.pick(['sea', 'garden', 'river', 'mountain']);
    const oldP = r.pick([85, 95, 105, 115]);
    const price = oldP + r.pick([10, 15, 20]);
    const park = r.pick([6, 8, 10, 12]);
    const ph = phone(r);
    const req = r.pick([['cot', "We're travelling with a baby, so could we have a cot in the room?"], ['fridge', 'Could we have a fridge in the room? I need to keep some medicine cold.'], ['heater', 'Could you put an extra heater in the room? I really feel the cold.']]);
    const src = r.pick([['magazine', 'I read an article about you in a travel magazine.'], ['newspaper', 'There was an advert in the local newspaper.'], ['friend', 'A friend of mine stayed with you last year and recommended you.']]);
    const sp = spell(guest.sur);
    const lines = [
      L('A', 'Good morning, ' + hotel + ' Hotel, ' + recep.first + ' speaking. How can I help you?'),
      L('B', "Hello. I'd like to book a room, please."),
      L('A', 'Certainly. Can I take your surname first?'),
      L('B', "Yes, it's " + guest.sur + '. That\'s ' + sp.display + '.', "Yes, it's " + guest.sur + ". That's " + sp.speech + '.'),
      L('A', 'Thank you. And when would you like to arrive?'),
      L('B', 'On the ' + dt.d + ', if possible. We want to stay for ' + U.numWord(nights) + ' nights.', 'On ' + dt.s + ', if possible. We want to stay for ' + U.numWord(nights) + ' nights.'),
      L('A', "Let me check… yes, we have availability. What kind of room would you like? We have single, double, twin and family rooms."),
      L('B', 'A ' + room + ' room, please. Is it possible to have a view?'),
      L('A', "Most of our " + room + " rooms look onto the car park, I'm afraid, but there's one left with a " + view + ' view.'),
      L('B', "Oh, I'll take that one. How much is it per night?"),
      L('A', 'The price on our website is ' + money(oldP).d + ', but that was last season. The rate is now ' + money(price).d + ' per night, including breakfast.', 'The price on our website is ' + money(oldP).s + ', but that was last season. The rate is now ' + money(price).s + ' per night, including breakfast.'),
      L('B', "That's fine. And is there parking at the hotel?"),
      L('A', 'Yes, we have our own car park. It costs ' + money(park).d + ' per day.', 'Yes, we have our own car park. It costs ' + money(park).s + ' per day.'),
      L('B', 'OK. Can I give you a contact number?'),
      L('A', 'Yes, please.'),
      L('B', "It's " + ph.d + '.', "It's " + ph.s + '.'),
      L('A', 'Thank you. Do you have any special requests?'),
      L('B', req[1]),
      L('A', "No problem at all. And just one last question: how did you hear about us?"),
      L('B', src[1]),
      L('A', "Wonderful. That's all booked for you, " + (g2 === 'f' ? 'Ms' : 'Mr') + ' ' + guest.sur + '. We look forward to seeing you.'),
    ];
    return {
      title: hotel + ' Hotel booking', context: 'You will hear a ' + (g2 === 'f' ? 'woman' : 'man') + ' phoning a hotel to book a room.',
      speakers: { A: { name: recep.first + ' (receptionist)', g: g1 }, B: { name: guest.first + ' ' + guest.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'HOTEL BOOKING FORM', instr: FORM_INSTR, qs: [
        gap('Surname', guest.sur), gap('Arrival date', dt.a, { ev: dt.d }), gap('Number of nights', [String(nights), U.numWord(nights)], { ev: U.numWord(nights) + ' nights' }),
        gap('Type of room', room), gap('View', [view, view + ' view']), gap('Price per night: £____', money(price).a, { ev: money(price).d }),
        gap('Parking: £____ per day', money(park).a, { ev: money(park).d }), gap('Phone number', ph.a, { limit: 0, ev: ph.d }),
        gap('Special request: a ____', req[0]), gap('Heard about hotel from a ____', src[0]),
      ] }],
    };
  });

  // 2. Gym membership
  P1.push(function gym(r) {
    const [g1, g2] = pair(r);
    const staff = person(r, g1), cust = person(r, g2);
    const club = r.pick(['FitZone', 'Pulse', 'Riverside Leisure', 'Peak Performance', 'Active Life']);
    const num = r.int(12, 98);
    const st = r.pick(STREET), stt = r.pick(STYPE);
    const pc = postcode(r);
    const plan = r.pick([['off-peak', 'gold'], ['silver', 'gold'], ['student', 'standard']]);
    const fee = r.pick([24, 29, 32, 35, 39]);
    const startD = date(r);
    const cls = r.pick(['yoga', 'pilates', 'spinning', 'boxing', 'zumba']);
    const otherCls = r.pick(['aerobics', 'circuit training'].filter((x) => x !== cls));
    const injury = r.pick([['knee', 'I had a knee injury last year, so I need to be careful.'], ['back', 'I sometimes have problems with my back.'], ['shoulder', 'I hurt my shoulder playing tennis a while ago.']]);
    const pay = r.pick([['direct debit', 'by direct debit'], ['credit card', 'with my credit card']]);
    const sp = spell(cust.sur), sps = spell(st);
    const lines = [
      L('A', 'Hi, welcome to ' + club + '. Are you interested in joining?'),
      L('B', 'Yes, I\'d like to find out about membership.'),
      L('A', "Great. I'll just fill in this form for you. What's your surname?"),
      L('B', "It's " + cust.sur + ', ' + sp.display + '.', "It's " + cust.sur + ', ' + sp.speech + '.'),
      L('A', 'And your address?'),
      L('B', num + ' ' + st + ' ' + stt + ". That's " + sps.display + '.', num + ' ' + st + ' ' + stt + ". That's " + sps.speech + '.'),
      L('A', 'And the postcode?'),
      L('B', "It's " + pc.d + '.', "It's " + pc.s + '.'),
      L('A', 'Thanks. Now, we have three types of membership. Our ' + plan[1] + ' membership gives you access at any time, while ' + plan[0] + ' membership is cheaper.'),
      L('B', "I work from home, so I don't mind when I come. I'll go for the " + plan[0] + ' option.'),
      L('A', "Good choice. That's normally " + money(fee + 6).d + ' a month, but there\'s a special offer this month, so it\'s ' + money(fee).d + '.', "Good choice. That's normally " + money(fee + 6).s + " a month, but there's a special offer this month, so it's " + money(fee).s + '.'),
      L('B', 'Great. When can I start?'),
      L('A', 'Any time. When would suit you?'),
      L('B', 'How about ' + startD.d + '?', 'How about ' + startD.s + '?'),
      L('A', "Perfect. Are you interested in any of our classes? We run " + otherCls + ' and ' + cls + ' classes, among others.'),
      L('B', "I tried " + otherCls + " before and didn't enjoy it. I'd like to try " + cls + '.'),
      L('A', 'OK. Do you have any injuries or health problems we should know about?'),
      L('B', injury[1]),
      L('A', "Thanks, I'll make a note so the trainers know. And how would you like to pay?"),
      L('B', "I'll pay " + pay[1] + ', please.'),
    ];
    return {
      title: club + ' membership', context: 'You will hear a conversation between a sports club receptionist and a new member.',
      speakers: { A: { name: staff.first + ' (receptionist)', g: g1 }, B: { name: cust.first + ' ' + cust.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: club.toUpperCase() + ' — NEW MEMBER', instr: FORM_INSTR, qs: [
        gap('Surname', cust.sur), gap('Address: ' + num + ' ____ ' + stt, st), gap('Postcode', pc.a, { limit: 0, ev: pc.d }),
        gap('Type of membership', [plan[0], plan[0] + ' membership']), gap('Monthly fee: £____', money(fee).a, { ev: money(fee).d }),
        gap('Start date', startD.a, { ev: startD.d }), gap('Class interested in', cls), gap('Health issue: ____ problem/injury', injury[0]),
        gap('Payment method', pay[0]),
      ] }],
    };
  });

  // 3. Library registration
  P1.push(function library(r) {
    const [g1, g2] = pair(r);
    const lib = person(r, g1), u = person(r, g2);
    const job = r.pick(['nurse', 'engineer', 'accountant', 'designer', 'pharmacist', 'architect', 'chef']);
    const ph = phone(r);
    const idDoc = r.pick([['passport', 'I have my passport here.'], ['driving licence', "I've got my driving licence."]]);
    const maxB = r.pick([8, 10, 12, 15]);
    const weeks = r.pick([2, 3, 4]);
    const fine = r.pick([15, 20, 25, 30]);
    const day = r.pick(['Thursday', 'Wednesday', 'Friday']);
    const late = r.pick([8, 9]);
    const hobby = r.pick(['history', 'gardening', 'cookery', 'travel', 'science fiction']);
    const sp = spell(u.sur);
    const lines = [
      L('A', 'Good afternoon. Can I help you?'),
      L('B', "Yes, I've just moved to the area and I'd like to join the library."),
      L('A', "Of course. I'll need a few details. What's your full name?"),
      L('B', u.first + ' ' + u.sur + '. The surname is spelt ' + sp.display + '.', u.first + ' ' + u.sur + '. The surname is spelt ' + sp.speech + '.'),
      L('A', 'Thank you. And what do you do?'),
      L('B', "I'm a " + job + '. I work at the hospital — well, nearby, anyway.'),
      L('A', 'And a contact number?'),
      L('B', "Sure, it's " + ph.d + '.', "Sure, it's " + ph.s + '.'),
      L('A', 'I also need to see some identification with your photo on it.'),
      L('B', idDoc[1]),
      L('A', "That's fine. So, with an adult card you can borrow up to " + U.numWord(maxB) + ' books at a time.'),
      L('B', 'And how long can I keep them?'),
      L('A', 'For ' + U.numWord(weeks) + " weeks. You can renew them online if you need longer. If books are late, there's a fine of " + fine + 'p per day.', 'For ' + U.numWord(weeks) + " weeks. You can renew them online if you need longer. If books are late, there's a fine of " + fine + ' pence per day.'),
      L('B', 'OK. What time do you close?'),
      L('A', 'Usually at six, but on ' + day + 's we stay open until ' + U.numWord(late) + " o'clock."),
      L('B', "That's useful. Do you have a good " + hobby + ' section? That\'s what I mostly read.'),
      L('A', "We do — it's on the first floor. I'll note that down, and we'll email you when new " + hobby + ' books arrive.'),
    ];
    return {
      title: 'Library registration', context: 'You will hear a conversation in a public library.',
      speakers: { A: { name: lib.first + ' (librarian)', g: g1 }, B: { name: u.first + ' ' + u.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'CITY LIBRARY — APPLICATION', instr: FORM_INSTR, qs: [
        gap('Surname', u.sur), gap('Occupation', job), gap('Phone number', ph.a, { limit: 0, ev: ph.d }), gap('ID shown', idDoc[0]),
        gap('Maximum number of books', [String(maxB), U.numWord(maxB)], { ev: U.numWord(maxB) + ' books' }),
        gap('Loan period: ____ weeks', [String(weeks), U.numWord(weeks)], { ev: U.numWord(weeks) + ' weeks' }),
        gap('Late fine: ____p per day', [String(fine), fine + 'p'], { ev: fine + 'p' }), gap('Late opening day', day),
        gap('Late closing time', [late + ' pm', String(late), late + ":00", late + " o'clock", U.numWord(late) + " o'clock"], { ev: U.numWord(late) + " o'clock" }),
        gap('Reading interest', hobby),
      ] }],
    };
  });

  // 4. Evening course enrolment
  P1.push(function course(r) {
    const [g1, g2] = pair(r);
    const staff = person(r, g1), st = person(r, g2);
    const c = r.pick([['photography', 'a camera'], ['pottery', 'an apron'], ['Spanish', 'a dictionary'], ['creative writing', 'a notebook'], ['painting', 'an apron']]);
    const day = r.pick(['Monday', 'Tuesday', 'Wednesday', 'Thursday']);
    const wrongDay = r.pick(DAYS.slice(0, 5).filter((d) => d !== day));
    const t = time(r.pick([6, 7]), r.pick([0, 30]), true);
    const weeks = r.pick([8, 10, 12]);
    const room = r.int(11, 39);
    const fee = r.pick([120, 140, 160, 180]);
    const conc = fee - r.pick([30, 40, 50]);
    const tutor = r.pick(SUR);
    const tsp = spell(tutor);
    const lines = [
      L('A', 'Adult Education Centre, good evening.'),
      L('B', "Hello. I'm calling about the " + c[0] + ' course in your brochure.'),
      L('A', 'Ah yes, that\'s very popular. It used to run on ' + wrongDay + 's, but this year it\'s on ' + day + ' evenings.'),
      L('B', 'What time does it start?'),
      L('A', 'At ' + t.d + ', and it finishes two hours later.', 'At ' + t.s + ', and it finishes two hours later.'),
      L('B', 'And how long does the course last?'),
      L('A', U.cap(U.numWord(weeks)) + ' weeks altogether.'),
      L('B', 'Where is it held?'),
      L('A', 'In the main building, room ' + room + '. That\'s on the second floor.'),
      L('B', 'And how much does it cost?'),
      L('A', 'The full fee is ' + money(fee).d + ", but if you're a student or over sixty, there's a reduced price of " + money(conc).d + '.', 'The full fee is ' + money(fee).s + ", but if you're a student or over sixty, there's a reduced price of " + money(conc).s + '.'),
      L('B', "I'm a student, so that's great. Do I need to bring anything?"),
      L('A', 'Just ' + c[1] + '. Everything else is provided.'),
      L('B', "Who's the tutor?"),
      L('A', 'Her name is Jane ' + tutor + ', ' + tsp.display + '. She\'s been teaching here for years.', 'Her name is Jane ' + tutor + ', ' + tsp.speech + ". She's been teaching here for years."),
      L('B', 'Lovely. Can I enrol now?'),
      L('A', "Of course. Let's start with your name…"),
    ];
    return {
      title: 'Evening course enquiry', context: 'You will hear someone phoning an adult education centre about a course.',
      speakers: { A: { name: staff.first + ' (centre staff)', g: g1 }, B: { name: st.first, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'COURSE INFORMATION', instr: NOTES_INSTR, qs: [
        gap('Course', c[0]), gap('Day', day), gap('Start time', t.a, { ev: t.d }), gap('Length of course: ____ weeks', [String(weeks), U.numWord(weeks)], { ev: U.cap(U.numWord(weeks)) + ' weeks' }),
        gap('Room number', String(room)), gap('Full fee: £____', money(fee).a, { ev: money(fee).d }), gap('Reduced fee: £____', money(conc).a, { ev: money(conc).d }),
        gap('Bring: ____', [c[1].replace(/^an? /, ''), c[1]]), gap('Tutor: Jane ____', tutor),
      ] }],
    };
  });

  // 5. Lost property
  P1.push(function lost(r) {
    const [g1, g2] = pair(r);
    const off = person(r, g1), c = person(r, g2);
    const item = r.pick(['backpack', 'suitcase', 'laptop bag', 'sports bag']);
    const col = r.pick(['dark green', 'navy blue', 'grey', 'purple', 'brown']);
    const brand = r.pick(['Explorer', 'Nomad', 'Trekka', 'Vantage']);
    const bus = r.int(14, 88);
    const wrongBus = bus + r.pick([10, 20]);
    const day = r.pick(DAYS.slice(0, 5));
    const content = r.pick([['camera', 'my camera — that\'s the most valuable thing'], ['jacket', 'a waterproof jacket'], ['textbooks', 'some textbooks for my course']]);
    const label = r.pick(['red ribbon', 'yellow label', 'name tag']);
    const ph = phone(r);
    const sp = spell(c.sur);
    const lines = [
      L('A', 'City Transport Lost Property Office. How can I help?'),
      L('B', "Hello, I left a bag on a bus yesterday and I'm hoping someone handed it in."),
      L('A', "Let me take some details. What kind of bag is it?"),
      L('B', "It's a " + item + '. A ' + col + ' one.'),
      L('A', 'Is there a brand name on it?'),
      L('B', "Yes, it's made by a company called " + brand + '. The name is on the front.'),
      L('A', 'And which bus were you on?'),
      L('B', 'The number ' + wrongBus + '… no, sorry, I changed buses. It was the ' + bus + '.'),
      L('A', 'And what day was that?'),
      L('B', 'Last ' + day + ', in the afternoon.'),
      L('A', 'What was inside the bag?'),
      L('B', 'Mainly ' + content[1] + '.'),
      L('A', 'Is there anything that makes it easy to recognise?'),
      L('B', "Yes, there's a " + label + ' tied to the handle.'),
      L('A', "OK. Can I have your surname?"),
      L('B', c.sur + '. ' + sp.display + '.', c.sur + '. ' + sp.speech + '.'),
      L('A', 'And a phone number?'),
      L('B', ph.d + '.', ph.s + '.'),
      L('A', "Thanks. We'll call you as soon as we hear anything."),
    ];
    return {
      title: 'Lost property report', context: 'You will hear someone reporting a lost bag to a lost property office.',
      speakers: { A: { name: off.first + ' (officer)', g: g1 }, B: { name: c.first + ' ' + c.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'LOST PROPERTY REPORT', instr: FORM_INSTR, qs: [
        gap('Item', item), gap('Colour', col), gap('Brand', brand), gap('Bus number', String(bus)), gap('Day lost', day),
        gap('Main contents', content[0]), gap('Identifying feature: a ____ on the handle', label), gap('Surname', c.sur), gap('Phone', ph.a, { limit: 0, ev: ph.d }),
      ] }],
    };
  });

  // 6. Flat rental enquiry
  P1.push(function flat(r) {
    const [g1, g2] = pair(r);
    const ag = person(r, g1), c = person(r, g2);
    const area = r.pick(['Westfield', 'Northgate', 'Elmbridge', 'Kingsmead', 'Southwark Park']);
    const beds = r.pick([1, 2, 3]);
    const rent = r.pick([850, 950, 1100, 1250]);
    const dep = r.pick([4, 5, 6]);
    const avail = date(r);
    const furn = r.pick(['furnished', 'unfurnished']);
    const bills = r.pick(['water', 'internet', 'heating']);
    const walk = r.pick([5, 8, 10, 12, 15]);
    const ll = r.pick(SUR);
    const view = r.pick(['Saturday', 'Friday', 'Thursday']);
    const sp = spell(ll);
    const lines = [
      L('A', 'Hello, Homefinders Lettings.'),
      L('B', "Hi. I'm calling about the flat advertised in " + area + '.'),
      L('A', "Oh yes, it's a lovely flat. It has " + U.numWord(beds) + ' bedroom' + (beds > 1 ? 's' : '') + ' and a large kitchen.'),
      L('B', 'How much is the rent?'),
      L('A', 'The advert says ' + money(rent + 100).d + ' a month, but the landlord has reduced it to ' + money(rent).d + '.', 'The advert says ' + money(rent + 100).s + ' a month, but the landlord has reduced it to ' + money(rent).s + '.'),
      L('B', "That's good news. Is there a deposit?"),
      L('A', "Yes, it's equal to " + U.numWord(dep) + " weeks' rent."),
      L('B', 'When is it available?'),
      L('A', 'From ' + avail.d + '.', 'From ' + avail.s + '.'),
      L('B', 'Is it furnished?'),
      L('A', "It's " + furn + '. ' + (furn === 'furnished' ? 'There are beds, a sofa and a dining table.' : 'So you would need to bring your own furniture.')),
      L('B', 'And are any bills included?'),
      L('A', 'Only the ' + bills + '. You pay for electricity yourself.'),
      L('B', 'How far is it from the station?'),
      L('A', "It's about a " + walk + '-minute walk.', "It's about a " + U.numWord(walk) + ' minute walk.'),
      L('B', 'Could I arrange a viewing? And who is the landlord?'),
      L('A', 'The landlord is Mr ' + ll + ' — ' + sp.display + '. He can show you round on ' + view + ' morning.', 'The landlord is Mr ' + ll + ', ' + sp.speech + '. He can show you round on ' + view + ' morning.'),
    ];
    return {
      title: 'Flat to rent in ' + area, context: 'You will hear someone phoning a letting agency about a flat.',
      speakers: { A: { name: ag.first + ' (agent)', g: g1 }, B: { name: c.first, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'RENTAL ENQUIRY', instr: NOTES_INSTR, qs: [
        gap('Area', area), gap('Number of bedrooms', [String(beds), U.numWord(beds)], { ev: U.numWord(beds) + ' bedroom' }), gap('Monthly rent: £____', money(rent).a, { ev: money(rent).d }),
        gap("Deposit: ____ weeks' rent", [String(dep), U.numWord(dep)], { ev: U.numWord(dep) + ' weeks' }), gap('Available from', avail.a, { ev: avail.d }), gap('Furniture: ____', furn),
        gap('Bill included', bills), gap('Walk to station: ____ minutes', [String(walk)], { ev: walk + '-minute' }), gap('Landlord: Mr ____', ll), gap('Viewing day', view),
      ] }],
    };
  });

  // 7. Car hire
  P1.push(function car(r) {
    const [g1, g2] = pair(r);
    const ag = person(r, g1), c = person(r, g2);
    const loc = r.pick(['airport', 'train station', 'city centre']);
    const d1 = date(r, r.int(3, 9));
    const days = r.pick([3, 4, 5, 7]);
    const size = r.pick(['small', 'medium', 'large']);
    const wrongSize = size === 'small' ? 'medium' : 'small';
    const price = r.pick([32, 38, 45, 52]);
    const extra = r.pick(['child seat', 'roof rack', 'satnav']);
    const years = r.pick([3, 5, 8, 12]);
    const ins = r.pick(['full', 'basic']);
    const sp = spell(c.sur);
    const lines = [
      L('A', 'Good morning, Easy Wheels car hire.'),
      L('B', "Hello, I'd like to hire a car, please."),
      L('A', 'Certainly. Where would you like to collect it?'),
      L('B', 'From your ' + loc + ' branch, if possible.'),
      L('A', 'And the date?'),
      L('B', 'On ' + d1.d + ', for ' + U.numWord(days) + ' days.', 'On ' + d1.s + ', for ' + U.numWord(days) + ' days.'),
      L('A', 'What size of car do you need?'),
      L('B', "I was thinking of a " + wrongSize + " car, but there'll be four of us with luggage… so a " + size + ' one would be better.'),
      L('A', "OK. That's " + money(price).d + ' per day, including tax.', "OK. That's " + money(price).s + ' per day, including tax.'),
      L('B', 'Fine. Can I add a ' + extra + '?'),
      L('A', 'Yes, that\'s no problem. How long have you had your driving licence?'),
      L('B', 'For ' + U.numWord(years) + ' years.'),
      L('A', 'Good. And would you like basic or full insurance?'),
      L('B', ins === 'full' ? "Full insurance, please. I'd rather not take any risks." : "Basic is fine. My credit card covers the rest."),
      L('A', 'And your surname, please?'),
      L('B', c.sur + ', ' + sp.display + '.', c.sur + ', ' + sp.speech + '.'),
    ];
    return {
      title: 'Car hire booking', context: 'You will hear a customer booking a hire car by phone.',
      speakers: { A: { name: ag.first + ' (agent)', g: g1 }, B: { name: c.first + ' ' + c.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'EASY WHEELS — BOOKING', instr: FORM_INSTR, qs: [
        gap('Pick-up location', loc === 'train station' ? [loc, 'station'] : [loc]), gap('Pick-up date', d1.a, { ev: d1.d }), gap('Number of days', [String(days), U.numWord(days)], { ev: U.numWord(days) + ' days' }),
        gap('Car size', size), gap('Price per day: £____', money(price).a, { ev: money(price).d }), gap('Extra: ____', extra),
        gap('Licence held for: ____ years', [String(years), U.numWord(years)], { ev: U.numWord(years) + ' years' }), gap('Insurance', [ins, ins + ' insurance']), gap('Surname', c.sur),
      ] }],
    };
  });

  // 8. Party booking at a restaurant
  P1.push(function party(r) {
    const [g1, g2] = pair(r);
    const mgr = person(r, g1), c = person(r, g2);
    const rest = r.pick(['The Olive Tree', 'Blue Lagoon', 'Riverside Grill', 'The Copper Pot']);
    const occ = r.pick(['birthday', 'retirement', 'graduation', 'anniversary']);
    const dt = date(r);
    const guests = r.int(18, 42);
    const roomN = r.pick(['Garden Room', 'Terrace', 'Library Room']);
    const veg = r.int(3, 8);
    const pp = r.pick([28, 32, 35, 40]);
    const dep = r.pick([50, 100, 150]);
    const music = r.pick(['jazz', 'piano', 'guitar']);
    const ph = phone(r);
    const lines = [
      L('A', 'Good afternoon, ' + rest + '. How can I help?'),
      L('B', "Hello, I'd like to book a room for a " + occ + ' party.'),
      L('A', 'Lovely. What date were you thinking of?'),
      L('B', dt.d + '.', dt.s + '.'),
      L('A', 'And how many guests?'),
      L('B', "About thirty… actually, I've just counted the replies. It's " + guests + '.', 'About thirty, actually, I have just counted the replies. It is ' + guests + '.'),
      L('A', 'Then the ' + roomN + ' would be perfect. It holds up to fifty.'),
      L('B', 'Great. Do you have vegetarian options? ' + U.cap(U.numWord(veg)) + ' of the guests are vegetarian.'),
      L('A', "Yes, our set menu always includes a vegetarian choice. The set menu is " + money(pp).d + ' per person.', 'Yes, our set menu always includes a vegetarian choice. The set menu is ' + money(pp).s + ' per person.'),
      L('B', 'And do you need a deposit?'),
      L('A', 'Yes, ' + money(dep).d + ' to confirm the booking.', 'Yes, ' + money(dep).s + ' to confirm the booking.'),
      L('B', 'Can we have music?'),
      L('A', "We can arrange live " + music + ' music for an extra charge, if you like.'),
      L('B', 'That sounds wonderful. Let\'s do that.'),
      L('A', 'Could I have a contact number?'),
      L('B', ph.d + '.', ph.s + '.'),
    ];
    return {
      title: 'Party booking at ' + rest, context: 'You will hear a customer booking a party at a restaurant.',
      speakers: { A: { name: mgr.first + ' (manager)', g: g1 }, B: { name: c.first, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'PRIVATE PARTY BOOKING', instr: FORM_INSTR, qs: [
        gap('Occasion', occ), gap('Date', dt.a, { ev: dt.d }), gap('Number of guests', String(guests)), gap('Room: the ____', roomN.replace(/^The /, '')),
        gap('Number of vegetarians', [String(veg), U.numWord(veg)], { ev: U.cap(U.numWord(veg)) + ' of the guests' }), gap('Price per person: £____', money(pp).a, { ev: money(pp).d }), gap('Deposit: £____', money(dep).a, { ev: money(dep).d }),
        gap('Music: live ____', music), gap('Contact number', ph.a, { limit: 0, ev: ph.d }),
      ] }],
    };
  });

  // 9. Job agency registration
  P1.push(function agency(r) {
    const [g1, g2] = pair(r);
    const ag = person(r, g1), c = person(r, g2);
    const cur = r.pick(['receptionist', 'sales assistant', 'waiter', 'administrator']);
    const yrs = r.pick([2, 3, 4, 6]);
    const want = r.pick(['office', 'hotel', 'museum', 'school']);
    const hours = r.pick(['part-time', 'full-time']);
    const lang = r.pick(['Spanish', 'French', 'German', 'Italian', 'Portuguese']);
    const sal = r.pick([18000, 21000, 24000, 26000]);
    const start = date(r);
    const ph = phone(r);
    const src = r.pick([['website', 'I found you on your website.'], ['radio', 'I heard your advert on the radio.'], ['newspaper', 'I saw your advert in the newspaper.']]);
    const sp = spell(c.sur);
    const lines = [
      L('A', 'Welcome to Star Recruitment. Are you looking for work?'),
      L('B', "Yes, I'd like to register with you."),
      L('A', "Great. What's your surname?"),
      L('B', c.sur + '. ' + sp.display + '.', c.sur + '. ' + sp.speech + '.'),
      L('A', 'And what do you do at the moment?'),
      L('B', "I'm working as a " + cur + '. I\'ve been doing that for ' + U.numWord(yrs) + ' years.'),
      L('A', 'What sort of job are you looking for?'),
      L('B', "Something in a " + want + ', ideally. I\'d like ' + hours + ' work.'),
      L('A', 'Do you speak any other languages?'),
      L('B', 'Yes, ' + lang + '. My mother is from ' + ({ Spanish: 'Spain', French: 'France', German: 'Germany', Italian: 'Italy', Portuguese: 'Portugal' })[lang] + '.'),
      L('A', "That's very useful. What salary are you hoping for?"),
      L('B', 'At least ' + sal.toLocaleString('en-GB') + ' pounds a year.', 'At least ' + sal + ' pounds a year.'),
      L('A', 'And when could you start?'),
      L('B', 'From ' + start.d + '.', 'From ' + start.s + '.'),
      L('A', 'Can I have a phone number?'),
      L('B', ph.d + '.', ph.s + '.'),
      L('A', 'Finally, how did you hear about us?'),
      L('B', src[1]),
    ];
    return {
      title: 'Job agency registration', context: 'You will hear a conversation at an employment agency.',
      speakers: { A: { name: ag.first + ' (consultant)', g: g1 }, B: { name: c.first + ' ' + c.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'STAR RECRUITMENT — CANDIDATE', instr: FORM_INSTR, qs: [
        gap('Surname', c.sur), gap('Current job', cur), gap('Experience: ____ years', [String(yrs), U.numWord(yrs)], { ev: U.numWord(yrs) + ' years' }), gap('Wants to work in a ____', want),
        gap('Hours', hours), gap('Other language', lang), gap('Minimum salary: £____', [String(sal), sal.toLocaleString('en-GB'), '£' + sal.toLocaleString('en-GB')], { ev: sal.toLocaleString('en-GB') }),
        gap('Available from', start.a, { ev: start.d }), gap('Phone', ph.a, { limit: 0, ev: ph.d }), gap('Heard about agency via', src[0]),
      ] }],
    };
  });

  // 10. Health clinic registration
  P1.push(function clinic(r) {
    const [g1, g2] = pair(r);
    const rec = person(r, g1), p = person(r, g2);
    const dob = date(r);
    const yr = r.int(1965, 2004);
    const num = r.int(3, 77);
    const st = r.pick(STREET);
    const allergy = r.pick(['penicillin', 'nuts', 'eggs', 'aspirin']);
    const job = r.pick(['teacher', 'electrician', 'student', 'journalist', 'plumber']);
    const rel = r.pick(['sister', 'brother', 'husband', 'wife', 'father', 'mother']);
    const ph = phone(r);
    const apptDay = r.pick(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']);
    const t = time(r.pick([9, 10, 11]), r.pick([15, 30, 45]), false);
    const sp = spell(p.sur), sps = spell(st);
    const lines = [
      L('A', 'Parkside Medical Centre. How can I help you?'),
      L('B', "Hello. I'd like to register as a new patient."),
      L('A', "Of course. Can I have your surname?"),
      L('B', "It's " + p.sur + '. ' + sp.display + '.', "It's " + p.sur + '. ' + sp.speech + '.'),
      L('A', 'And your date of birth?'),
      L('B', dob.d + ' ' + yr + '.', dob.s + ', ' + yr + '.'),
      L('A', 'And your address?'),
      L('B', num + ' ' + st + ' Road. That\'s ' + sps.display + '.', num + ' ' + st + " Road. That's " + sps.speech + '.'),
      L('A', 'Do you have any allergies?'),
      L('B', 'Yes, I\'m allergic to ' + allergy + '.'),
      L('A', 'Thanks. What do you do for a living?'),
      L('B', "I'm a " + job + '.'),
      L('A', 'And who should we contact in an emergency?'),
      L('B', 'My ' + rel + '. You can call ' + (['sister', 'wife', 'mother'].includes(rel) ? 'her' : 'him') + ' on ' + ph.d + '.', 'My ' + rel + '. You can call ' + (['sister', 'wife', 'mother'].includes(rel) ? 'her' : 'him') + ' on ' + ph.s + '.'),
      L('A', "Lovely. We'd like you to come in for a health check. Is " + (apptDay === 'Monday' ? 'Tuesday' : 'Monday') + ' OK?'),
      L('B', "I'm busy then, I'm afraid. Could I come on " + apptDay + '?'),
      L('A', 'Yes, at ' + t.d + '?', 'Yes, at ' + t.s + '?'),
      L('B', 'Perfect.'),
    ];
    return {
      title: 'Registering at a medical centre', context: 'You will hear someone registering at a medical centre.',
      speakers: { A: { name: rec.first + ' (receptionist)', g: g1 }, B: { name: p.first + ' ' + p.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'NEW PATIENT REGISTRATION', instr: FORM_INSTR, qs: [
        gap('Surname', p.sur), gap('Date of birth: ____ ' + yr, dob.a, { ev: dob.d }), gap('Address: ' + num + ' ____ Road', st), gap('Allergy', allergy),
        gap('Occupation', job), gap('Emergency contact (relationship)', rel), gap('Emergency phone', ph.a, { limit: 0, ev: ph.d }), gap('Health check day', apptDay), gap('Time', t.a, { ev: t.d }),
      ] }],
    };
  });

  // 11. Cycle tour booking
  P1.push(function tour(r) {
    const [g1, g2] = pair(r);
    const g = person(r, g1), c = person(r, g2);
    const tourN = r.pick(['Coastal', 'Castle', 'Forest', 'Vineyard', 'Lakes']);
    const dt = date(r, r.int(4, 8));
    const adults = r.int(2, 4), kids = r.int(1, 3);
    const bike = r.pick(['electric', 'mountain', 'road']);
    const meet = r.pick(['museum', 'cathedral', 'town hall', 'harbour']);
    const t = time(r.pick([8, 9, 10]), r.pick([0, 30]), false);
    const price = r.pick([35, 40, 45, 55]);
    const kprice = price - r.pick([10, 15, 20]);
    const lunch = r.pick(['picnic', 'café lunch']);
    const sp = spell(c.sur);
    const lines = [
      L('A', 'Hello, Pedal Tours. How can I help?'),
      L('B', "Hi, I'd like to book the " + tourN + ' tour, please.'),
      L('A', 'Great choice. Which date?'),
      L('B', dt.d + '.', dt.s + '.'),
      L('A', 'And how many people?'),
      L('B', U.cap(U.numWord(adults)) + ' adults and ' + U.numWord(kids) + ' child' + (kids > 1 ? 'ren' : '') + '.'),
      L('A', 'Would you like standard bikes or electric bikes?'),
      L('B', bike === 'electric' ? "Electric, please. The hills look quite steep." : "We'd like " + bike + ' bikes. We cycle a lot at home.'),
      L('A', "OK. The meeting point is outside the " + meet + '. We leave at ' + t.d + ' sharp.', "OK. The meeting point is outside the " + meet + '. We leave at ' + t.s + ' sharp.'),
      L('B', 'How much does it cost?'),
      L('A', money(price).d + ' for adults and ' + money(kprice).d + ' for children. Helmets are included.', money(price).s + ' for adults and ' + money(kprice).s + ' for children. Helmets are included.'),
      L('B', 'And lunch?'),
      L('A', 'You can choose a picnic or a café lunch.'),
      L('B', lunch === 'picnic' ? "A picnic sounds lovely if the weather's good." : "We'll have the café lunch. The children are fussy eaters."),
      L('A', 'Can I take a surname for the booking?'),
      L('B', c.sur + ', ' + sp.display + '.', c.sur + ', ' + sp.speech + '.'),
    ];
    return {
      title: tourN + ' cycle tour', context: 'You will hear a customer booking a guided bicycle tour.',
      speakers: { A: { name: g.first + ' (tour company)', g: g1 }, B: { name: c.first + ' ' + c.sur, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'PEDAL TOURS — BOOKING', instr: FORM_INSTR, qs: [
        gap('Tour', [tourN, tourN + ' tour']), gap('Date', dt.a, { ev: dt.d }), gap('Number of children', [String(kids), U.numWord(kids)], { ev: U.numWord(kids) + ' child' }), gap('Type of bike', bike),
        gap('Meeting point: outside the ____', meet), gap('Departure time', t.a, { ev: t.d }), gap('Adult price: £____', money(price).a, { ev: money(price).d }), gap('Child price: £____', money(kprice).a, { ev: money(kprice).d }),
        gap('Lunch', lunch.replace('café ', '') === lunch ? lunch : [lunch, 'cafe lunch']), gap('Surname', c.sur),
      ] }],
    };
  });

  // 12. Furniture delivery
  P1.push(function delivery(r) {
    const [g1, g2] = pair(r);
    const ag = person(r, g1), c = person(r, g2);
    const item = r.pick(['sofa', 'wardrobe', 'bookcase', 'dining table']);
    const col = r.pick(['cream', 'walnut', 'charcoal', 'white']);
    const L1 = 'ABCDEFGHKLMNPRSTW';
    const ord = L1[r.int(0, 16)] + L1[r.int(0, 16)] + r.int(1000, 9999);
    const ordS = speakChars(ord);
    const dt = date(r);
    const slot = r.pick(['morning', 'afternoon']);
    const num = r.int(4, 96);
    const st = r.pick(STREET);
    const floor = r.pick(['second', 'third', 'fourth']);
    const remain = r.pick([180, 240, 320, 450]);
    const sp = spell(st);
    const lines = [
      L('A', 'Homestyle Furniture, customer services.'),
      L('B', "Hi, I'm calling to arrange the delivery of my " + item + '.'),
      L('A', 'Certainly. Do you have your order number?'),
      L('B', "Yes, it's " + ord + '.', "Yes, it's " + ordS + '.'),
      L('A', 'Thank you. That\'s a ' + item + ' in ' + col + ', correct?'),
      L('B', "That's right."),
      L('A', 'We can deliver on ' + dt.d + '. Would you prefer morning or afternoon?', 'We can deliver on ' + dt.s + '. Would you prefer morning or afternoon?'),
      L('B', slot === 'morning' ? "Morning, please. I work in the afternoons." : 'Afternoon would be better. I have an appointment in the morning.'),
      L('A', 'And the delivery address?'),
      L('B', num + ' ' + st + ' Road. ' + sp.display + '.', num + ' ' + st + ' Road. ' + sp.speech + '.'),
      L('A', 'Is it a house or a flat?'),
      L('B', "A flat, on the " + floor + " floor. And I should tell you, there's no lift."),
      L('A', "Thanks for letting me know. We'll send two people. There's a remaining balance of " + money(remain).d + ' to pay on delivery.', "Thanks for letting me know. We'll send two people. There's a remaining balance of " + money(remain).s + ' to pay on delivery.'),
    ];
    return {
      title: 'Furniture delivery', context: 'You will hear a customer arranging a furniture delivery.',
      speakers: { A: { name: ag.first + ' (customer services)', g: g1 }, B: { name: c.first, g: g2 } }, lines,
      groups: [{ type: 'form', title: 'DELIVERY DETAILS', instr: FORM_INSTR, qs: [
        gap('Item', item), gap('Colour', col), gap('Order number', ord, { limit: 0 }), gap('Delivery date', dt.a, { ev: dt.d }), gap('Time of day', slot),
        gap('Address: ' + num + ' ____ Road', st), gap('Floor', [floor, floor + ' floor']), gap('Problem: no ____', 'lift'), gap('Balance to pay: £____', money(remain).a, { ev: money(remain).d }),
      ] }],
    };
  });

  // ======================================================================
  // PART 2 TEMPLATES (monologues: MCQ + matching + notes)
  // ======================================================================
  const P2 = [];
  const mcq = (prompt, options, answer, ev) => ({ type: 'mcq', prompt, options, answer, ev });
  const LET = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

  // 1. Museum visitor information
  P2.push(function museum(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const name = r.pick(['Harbourside', 'Northfield', 'Riverbank', 'Castle Hill']) + ' Museum';
    const closed = r.pick(['Tuesday', 'Wednesday', 'Thursday']);
    const adult = r.pick([12, 14, 16]);
    const conc = adult - 4;
    const fam = adult * 3;
    const tourT = time(r.pick([11, 2]), 0, true);
    const floors = r.shuffle(['café', 'gift shop', 'children\'s play area', 'temporary exhibition', 'lecture theatre']).slice(0, 4);
    const floorNames = ['basement', 'ground floor', 'first floor', 'second floor'];
    const highlight = r.pick(['a Viking ship', 'a dinosaur skeleton', 'an ancient Egyptian mummy', 'a steam locomotive']);
    const parkOpt = r.pick(['the station car park', 'the shopping centre car park']);
    const lines = [L('A', "Good morning, and welcome to the " + name + ". I'm going to give you some information to help you plan your visit.")];
    lines.push(L('A', "First, opening times. Many people assume we're closed on Mondays, like a lot of museums, but in fact we're open seven days a week in summer. In winter, however, we close every " + closed + '.'));
    lines.push(L('A', 'Tickets cost ' + money(adult).d + ' for adults and ' + money(conc).d + ' for students and seniors. A family ticket, for two adults and up to three children, is ' + money(fam).d + '. Children under five go free.', 'Tickets cost ' + money(adult).s + ' for adults and ' + money(conc).s + ' for students and seniors. A family ticket, for two adults and up to three children, is ' + money(fam).s + '. Children under five go free.'));
    lines.push(L('A', 'Free guided tours leave from the main entrance at ' + tourT.d + ' every day. There used to be a morning tour as well, but that has stopped because of staff shortages.', 'Free guided tours leave from the main entrance at ' + tourT.s + ' every day. There used to be a morning tour as well, but that has stopped because of staff shortages.'));
    lines.push(L('A', "Now, the layout of the building. In the basement you'll find the " + floors[0] + '. On the ground floor there\'s the ' + floors[1] + ', and the ' + floors[2] + ' is on the first floor. Finally, the ' + floors[3] + ' is on the second floor.'));
    lines.push(L('A', "Our most popular exhibit is " + highlight + ", which is in the main hall. Please note that photography is allowed everywhere except in the temporary exhibition."));
    lines.push(L('A', "If you're driving, our own car park is quite small, so we recommend " + parkOpt + ", which is only a five-minute walk away. Enjoy your visit!"));
    const others = ['Monday', 'Tuesday', 'Wednesday', 'Thursday'].filter((d) => d !== closed);
    const opts1 = r.shuffle([closed, 'Monday', others.find((d) => d !== 'Monday')]);
    const opts3 = r.shuffle([highlight, ...['a Viking ship', 'a dinosaur skeleton', 'an ancient Egyptian mummy', 'a steam locomotive'].filter((x) => x !== highlight).slice(0, 2)]);
    return {
      title: name + ' — visitor information', context: 'You will hear a talk giving information to visitors at a museum.',
      speakers: { A: { name: 'Guide', g } }, lines,
      groups: [
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: [
          mcq('In winter, the museum is closed on', opts1, opts1.indexOf(closed), closed),
          mcq("What is the museum's most popular exhibit?", opts3, opts3.indexOf(highlight), highlight),
          (() => { const why = r.shuffle(['staff shortages', 'low visitor numbers', 'building work']); return mcq('Why has the morning tour stopped?', why, why.indexOf('staff shortages'), 'staff shortages'); })(),
        ] },
        { type: 'match', instr: 'Where is each facility? Choose the correct letter, A–D.', options: floorNames.map(U.cap), qs: floors.map((f, i) => ({ type: 'match', prompt: U.cap(f), answer: i, ev: f })) },
        { type: 'notes', title: 'Ticket prices', instr: NOTES_INSTR, qs: [
          gap('Students and seniors: £____', money(conc).a, { ev: money(conc).d }), gap('Family ticket: £____', money(fam).a, { ev: money(fam).d }), gap('Guided tour time', tourT.a, { ev: tourT.d }),
        ] },
      ],
    };
  });

  // 2. Community festival
  P2.push(function festival(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const town = r.pick(['Elmford', 'Brockley', 'Ashwell', 'Penhurst']);
    const evs = r.shuffle(['a street food market', 'a classic car show', 'an outdoor film screening', 'a children\'s parade', 'a fireworks display', 'a craft fair']).slice(0, 5);
    const days = ['Friday', 'Saturday', 'Sunday'];
    const assign = evs.map(() => r.int(0, 2));
    const venue = r.pick(['Victoria Park', 'the Market Square', 'the riverside meadow']);
    const tick = r.pick([5, 6, 8]);
    const bus = r.pick([20, 30]);
    const vol = r.pick(['litter pickers', 'stewards', 'first aiders']);
    const lines = [L('A', "Hello, and thanks for tuning in to Radio " + town + ". This weekend is the annual " + town + " Festival, so here's what's happening.")];
    lines.push(L('A', 'The festival takes place in ' + venue + ' this year, not in the town centre as in previous years, because of road works.'));
    evs.forEach((e, i) => lines.push(L('A', i === 0 ? 'On ' + days[assign[i]] + ' there will be ' + e + '.' : U.cap(r.pick(['also', 'then', 'and']) === 'also' ? 'There will also be ' + e + ' on ' + days[assign[i]] + '.' : U.cap(e) + ' is planned for ' + days[assign[i]] + '.'))));
    lines.push(L('A', 'Most events are free, but there is a charge of ' + money(tick).d + ' for the outdoor film screening, because of the cost of hiring the screen.', 'Most events are free, but there is a charge of ' + money(tick).s + ' for the outdoor film screening, because of the cost of hiring the screen.'));
    lines.push(L('A', "Parking will be very limited, so we're asking people to use the special shuttle bus, which runs every " + bus + " minutes from the railway station."));
    lines.push(L('A', "And finally, the organisers are still looking for volunteers. They especially need " + vol + ", so if you can help, please visit the festival website."));
    const venues = r.shuffle([venue, 'the town centre', ...['Victoria Park', 'the Market Square', 'the riverside meadow'].filter((x) => x !== venue).slice(0, 1)]);
    const vols = r.shuffle([vol, ...['litter pickers', 'stewards', 'first aiders'].filter((x) => x !== vol)]);
    return {
      title: town + ' Festival programme', context: 'You will hear a local radio presenter talking about a festival.',
      speakers: { A: { name: 'Radio presenter', g } }, lines,
      groups: [
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: [
          mcq('Where is the festival this year?', venues, venues.indexOf(venue), venue),
          mcq('Which volunteers are especially needed?', vols, vols.indexOf(vol), vol),
        ] },
        { type: 'match', instr: 'On which day will each event take place? Choose A, B or C.', options: days, qs: evs.map((e, i) => ({ type: 'match', prompt: U.cap(e.replace(/^an? /, '')), answer: assign[i], ev: e })) },
        { type: 'notes', title: 'Practical information', instr: NOTES_INSTR, qs: [
          gap('Film screening ticket: £____', money(tick).a, { ev: money(tick).d }), gap('Shuttle bus every ____ minutes', [String(bus), U.numWord(bus)], { ev: bus + ' minutes' }), gap('Shuttle bus leaves from the railway ____', 'station'),
        ] },
      ],
    };
  });

  // 3. Sports centre orientation
  P2.push(function sports(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const poolOpen = time(r.pick([6, 7]), r.pick([0, 30]), false);
    const lanes = r.pick(['early morning', 'lunchtime']);
    const gymInd = r.pick(['30 minutes', '45 minutes', 'one hour']);
    const locker = r.pick(['a one-pound coin', 'a token from reception', 'your membership card']);
    const ban = r.pick(['glass bottles', 'outdoor shoes', 'mobile phones']);
    const classF = r.pick(['three days', 'one week', 'two days']);
    const fac = r.shuffle(['sauna', 'climbing wall', 'squash courts', 'dance studio', 'crèche']).slice(0, 4);
    const locs = ['next to the pool', 'on the top floor', 'by the main entrance', 'behind the café'];
    const lines = [L('A', "Good evening, everyone, and welcome to your induction at Northside Sports Centre. I'll explain how things work here.")];
    lines.push(L('A', 'The pool opens at ' + poolOpen.d + ' on weekdays. Lane swimming, for serious swimmers, is only available ' + (lanes === 'early morning' ? 'in the early morning' : 'at lunchtime') + '; the rest of the day is for general swimming.', 'The pool opens at ' + poolOpen.s + ' on weekdays. Lane swimming, for serious swimmers, is only available ' + (lanes === 'early morning' ? 'in the early morning' : 'at lunchtime') + '; the rest of the day is for general swimming.'));
    lines.push(L('A', 'Before using the gym, everyone must complete an induction session with a trainer. It lasts ' + gymInd + ', and you can book it at reception.'));
    lines.push(L('A', 'The lockers in the changing rooms need ' + locker + '. Please do not bring ' + ban + ' into the pool area or the gym.'));
    lines.push(L('A', 'You can book fitness classes up to ' + classF + ' in advance using our app.'));
    lines.push(L('A', 'A few other facilities: the ' + fac[0] + ' is ' + locs[0] + ', the ' + fac[1] + ' is ' + locs[1] + ', you\'ll find the ' + fac[2] + ' ' + locs[2] + ', and the ' + fac[3] + ' is ' + locs[3] + '.'));
    const lo = r.shuffle(['early morning', 'lunchtime', 'evening']);
    const lk = r.shuffle(['a one-pound coin', 'a token from reception', 'your membership card']);
    const bn = r.shuffle(['glass bottles', 'outdoor shoes', 'mobile phones']);
    return {
      title: 'Sports centre induction', context: 'You will hear a talk for new members of a sports centre.',
      speakers: { A: { name: 'Manager', g } }, lines,
      groups: [
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: [
          mcq('Lane swimming is available', lo, lo.indexOf(lanes), lanes),
          mcq('The lockers need', lk, lk.indexOf(locker), locker),
          mcq('What must members not bring into the pool or gym?', bn, bn.indexOf(ban), ban),
        ] },
        { type: 'match', instr: 'Where is each facility? Choose the correct letter, A–D.', options: locs.map(U.cap), qs: fac.map((f, i) => ({ type: 'match', prompt: U.cap(f), answer: i, ev: f })) },
        { type: 'notes', title: 'Key information', instr: NOTES_INSTR, qs: [
          gap('Pool opens on weekdays at', poolOpen.a, { ev: poolOpen.d }), gap('Gym induction length', [gymInd, gymInd.replace('one hour', '1 hour')], { limit: 3 }), gap('Classes can be booked ____ in advance', [classF, classF.replace('one', '1').replace('two', '2').replace('three', '3')], { limit: 3 }),
        ] },
      ],
    };
  });

  // 4. New city park
  P2.push(function park(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const pname = r.pick(['Millennium', 'Greenway', 'Riverside', 'Jubilee']) + ' Park';
    const yr = r.pick([2, 3, 4]);
    const cost = r.pick([4, 6, 8, 12]);
    const feats = r.shuffle(['a wildlife pond', 'an outdoor gym', 'a skate park', 'a rose garden', 'a picnic area', 'a children\'s playground']).slice(0, 4);
    const zones = ['near the north gate', 'beside the lake', 'in the south-west corner', 'next to the visitor centre'];
    const tree = r.pick([500, 800, 1200]);
    const dog = r.pick(['the lake area', 'the playground', 'the rose garden']);
    const hrs = time(r.pick([7, 8]), 0, false);
    const lines = [L('A', "Good morning. I'm here from the city council to tell you about " + pname + ', which opens to the public next month.')];
    lines.push(L('A', 'The project took ' + U.numWord(yr) + ' years to complete and cost ' + U.numWord(cost) + ' million pounds, most of which came from a national lottery grant rather than local taxes.'));
    lines.push(L('A', 'Volunteers from local schools helped to plant ' + tree + ' trees, which we hope will attract more birds to the area.'));
    lines.push(L('A', 'Let me tell you where the main features are. You\'ll find ' + feats[0] + ' ' + zones[0] + '. ' + U.cap(feats[1]) + ' is ' + zones[1] + '. ' + U.cap(feats[2]) + ' has been built ' + zones[2] + ', and ' + feats[3] + ' is ' + zones[3] + '.'));
    lines.push(L('A', 'Dogs are welcome, but they must be kept on a lead in ' + dog + '.'));
    lines.push(L('A', 'The park will open every day at ' + hrs.d + ' and close at sunset. Parking is limited, so we encourage visitors to come by bike.', 'The park will open every day at ' + hrs.s + ' and close at sunset. Parking is limited, so we encourage visitors to come by bike.'));
    const fund = r.shuffle(['a national lottery grant', 'local taxes', 'private companies']);
    const dg = r.shuffle(['the lake area', 'the playground', 'the rose garden']);
    return {
      title: pname + ' opening', context: 'You will hear a council officer talking about a new park.',
      speakers: { A: { name: 'Council officer', g } }, lines,
      groups: [
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: [
          mcq('Most of the money for the park came from', fund, fund.indexOf('a national lottery grant'), 'national lottery grant'),
          mcq('Dogs must be on a lead in', dg, dg.indexOf(dog), dog),
        ] },
        { type: 'match', instr: 'Where is each feature located? Choose the correct letter, A–D.', options: zones.map(U.cap), qs: feats.map((f, i) => ({ type: 'match', prompt: U.cap(f.replace(/^an? /, '')), answer: i, ev: f.replace(/^an? /, '') })) },
        { type: 'notes', title: 'Park facts', instr: NOTES_INSTR, qs: [
          gap('Time to build: ____ years', [String(yr), U.numWord(yr)], { ev: U.numWord(yr) + ' years' }), gap('Cost: £____ million', [String(cost), U.numWord(cost)], { ev: U.numWord(cost) + ' million' }),
          gap('Number of trees planted', String(tree)), gap('Opening time', hrs.a, { ev: hrs.d }),
        ] },
      ],
    };
  });

  // 5. Wildlife centre volunteers
  P2.push(function volunteers(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const tasks = r.shuffle(['feeding the animals', 'cleaning the enclosures', 'guiding school groups', 'working in the shop', 'repairing fences']).slice(0, 4);
    const days = ['Monday', 'Wednesday', 'Friday', 'Saturday'];
    const assign = tasks.map((_, i) => i);
    const minH = r.pick([4, 6, 8]);
    const age = r.pick([16, 18]);
    const wear = r.pick(['strong boots', 'old clothes', 'a waterproof jacket']);
    const train = r.pick(['first aid', 'animal handling', 'health and safety']);
    const lines = [L('A', "Hello everyone, and thank you for volunteering at Oakwood Wildlife Centre. I'd like to explain how the volunteer programme works.")];
    lines.push(L('A', 'We ask all volunteers to give at least ' + U.numWord(minH) + ' hours a month, and you need to be at least ' + age + ' years old.'));
    lines.push(L('A', 'Everyone attends a training day first. The most important part is ' + train + ', which everyone must complete before working alone.'));
    lines.push(L('A', 'Here\'s the weekly schedule. On ' + days[0] + 's, volunteers help with ' + tasks[0] + '. ' + days[1] + ' is the day for ' + tasks[1] + '. On ' + days[2] + 's we need people for ' + tasks[2] + ', and on ' + days[3] + 's, volunteers are usually ' + tasks[3] + '.'));
    lines.push(L('A', 'Please wear ' + wear + ", as you'll be outside in all weather. Lunch isn't provided, but there's a staff room where you can eat."));
    lines.push(L('A', "Finally, volunteers get free entry for their family on weekends, and a discount in the café."));
    const tr = r.shuffle(['first aid', 'animal handling', 'health and safety']);
    const wr = r.shuffle(['strong boots', 'old clothes', 'a waterproof jacket']);
    return {
      title: 'Wildlife centre volunteering', context: 'You will hear a coordinator talking to new volunteers at a wildlife centre.',
      speakers: { A: { name: 'Coordinator', g } }, lines,
      groups: [
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: [
          mcq('Which training must everyone complete before working alone?', tr, tr.indexOf(train), train),
          mcq('Volunteers should wear', wr, wr.indexOf(wear), wear),
          (() => { const ben = r.shuffle(['free family entry at weekends', 'free lunch', 'a monthly payment']); return mcq('What benefit do volunteers receive?', ben, ben.indexOf('free family entry at weekends'), 'free entry for their family'); })(),
        ] },
        { type: 'match', instr: 'On which day does each task happen? Choose A–D.', options: days, qs: tasks.map((t, i) => ({ type: 'match', prompt: U.cap(t), answer: assign[i], ev: t })) },
        { type: 'notes', title: 'Requirements', instr: NOTES_INSTR, qs: [
          gap('Minimum hours per month', [String(minH), U.numWord(minH)], { ev: U.numWord(minH) + ' hours' }), gap('Minimum age', String(age)),
        ] },
      ],
    };
  });

  // 6. Campus tour
  P2.push(function campus(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const builds = r.shuffle(['Tower Building', 'Garden Building', 'Hilton Hall', 'Kingsley Building', 'Redwood Centre']).slice(0, 4);
    const services = r.shuffle(['the careers office', 'the medical centre', 'the language centre', 'student accommodation office', 'the IT help desk']).slice(0, 4);
    const libH = r.pick(['midnight', '11 pm', '10 pm']);
    const card = r.pick(['the library', 'the main reception', 'the students\' union']);
    const fair = r.pick(['Wednesday', 'Thursday', 'Friday']);
    const lines = [L('A', "Welcome to the university! I'm one of the student ambassadors, and I'll give you a quick introduction to the campus.")];
    lines.push(L('A', 'First, your student ID card. You collect it from ' + card + ', not from your department as many people think.'));
    lines.push(L('A', 'The main library is open until ' + libH + ' during term time, and it\'s open twenty-four hours a day during the exam period.'));
    lines.push(L('A', 'Now, some useful places. ' + U.cap(services[0]) + ' is in the ' + builds[0] + '. You\'ll find ' + services[1] + ' in the ' + builds[1] + '. ' + U.cap(services[2]) + ' has moved to the ' + builds[2] + ', and ' + services[3] + ' is in the ' + builds[3] + '.'));
    lines.push(L('A', 'Don\'t miss the clubs and societies fair on ' + fair + ' in the sports hall. There are over two hundred clubs to choose from.'));
    const cd = r.shuffle(['the library', 'the main reception', 'the students\' union']);
    const fd = r.shuffle(['Wednesday', 'Thursday', 'Friday']);
    const lh = r.shuffle(['midnight', '11 pm', '10 pm']);
    return {
      title: 'University campus tour', context: 'You will hear a student ambassador giving a campus tour to new students.',
      speakers: { A: { name: 'Student ambassador', g } }, lines,
      groups: [
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: [
          mcq('Where do students collect their ID card?', cd, cd.indexOf(card), card),
          mcq('During term time the library closes at', lh, lh.indexOf(libH), libH),
          mcq('When is the clubs and societies fair?', fd, fd.indexOf(fair), fair),
        ] },
        { type: 'match', instr: 'In which building is each service? Choose A–D.', options: builds, qs: services.map((s, i) => ({ type: 'match', prompt: U.cap(s.replace(/^the /, '')), answer: i, ev: s.replace(/^the /, '') })) },
        { type: 'notes', title: 'Fair details', instr: NOTES_INSTR, qs: [gap('The fair takes place in the sports ____', 'hall')] },
      ],
    };
  });

  // 7. Holiday resort activities
  P2.push(function resort(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const acts = r.shuffle(['kayaking', 'horse riding', 'snorkelling', 'cooking classes', 'rock climbing', 'yoga on the beach']).slice(0, 4);
    const prices = acts.map(() => r.pick([0, 15, 25, 40]));
    const priceLabels = ['free', '£15', '£25', '£40'];
    const ansIdx = prices.map((p) => [0, 15, 25, 40].indexOf(p));
    const book = r.pick(['the activities desk', 'the hotel app', 'your room phone']);
    const boatT = time(r.pick([9, 10]), r.pick([0, 30]), false);
    const kids = r.pick(['four', 'five', 'six']);
    const lines = [L('A', 'Good evening, and welcome to Sunset Bay Resort. Let me tell you about the activities available this week.')];
    acts.forEach((a, i) => lines.push(L('A', U.cap(a) + (prices[i] === 0 ? ' is completely free for guests.' : ' costs ' + prices[i] + ' pounds per person.'))));
    lines.push(L('A', 'All activities must be booked at least a day in advance using ' + book + '.'));
    lines.push(L('A', 'The boat trip to the island leaves every morning at ' + boatT.d + ' from the main pier.', 'The boat trip to the island leaves every morning at ' + boatT.s + ' from the main pier.'));
    lines.push(L('A', 'Our kids\' club is for children aged ' + kids + ' to twelve, and it\'s open every day except Sunday.'));
    const bk = r.shuffle(['the activities desk', 'the hotel app', 'your room phone']);
    return {
      title: 'Resort activities', context: 'You will hear a resort representative describing holiday activities.',
      speakers: { A: { name: 'Resort rep', g } }, lines,
      groups: [
        { type: 'match', instr: 'How much does each activity cost? Choose A–D.', options: priceLabels.map(U.cap), qs: acts.map((a, i) => ({ type: 'match', prompt: U.cap(a), answer: ansIdx[i], ev: a })) },
        { type: 'mcq', instr: 'Choose the correct letter, A, B or C.', qs: [mcq('Activities must be booked using', bk, bk.indexOf(book), book)] },
        { type: 'notes', title: 'Other information', instr: NOTES_INSTR, qs: [
          gap('Boat trip departure time', boatT.a, { ev: boatT.d }), gap('Boat leaves from the main ____', 'pier'), gap("Kids' club minimum age", [kids, String(['four', 'five', 'six'].indexOf(kids) + 4)], { ev: kids + ' to twelve' }), gap("Kids' club closed on", 'Sunday'),
        ] },
      ],
    };
  });

  // 8. Bus service changes
  P2.push(function buses(r) {
    const g = r.chance(0.5) ? 'f' : 'm';
    const routes = r.shuffle(['Route 5', 'Route 12', 'Route 18', 'Route 22', 'Route 31']).slice(0, 4);
    const changes = ['will run more often', 'will stop running on Sundays', 'will have a new final stop', 'will be replaced by a smaller bus'];
    const order = r.shuffle([0, 1, 2, 3]);
    const fare = r.pick([1.8, 2.2, 2.5]);
    const fareS = fare.toFixed(2);
    const app = r.pick(['CityGo', 'BusNow', 'TownHop']);
    const startD = date(r);
    const lines = [L('A', "This is a public announcement from Metro Buses about changes to our services from " + startD.d + '.', 'This is a public announcement from Metro Buses about changes to our services from ' + startD.s + '.')];
    routes.forEach((rt, i) => lines.push(L('A', rt + ' ' + changes[order[i]] + '.')));
    lines.push(L('A', 'The single adult fare will increase to ' + fareS + ' pounds, but day tickets will stay the same price.', 'The single adult fare will increase to ' + fareS.replace('.', ' pounds ') + ', but day tickets will stay the same price.'));
    lines.push(L('A', 'You can buy tickets and check live times on our new app, called ' + app + '. Cash will still be accepted on all buses.'));
    return {
      title: 'Bus service changes', context: 'You will hear an announcement about changes to bus services.',
      speakers: { A: { name: 'Announcer', g } }, lines,
      groups: [
        { type: 'match', instr: 'What change will happen to each route? Choose A–D.', options: changes.map(U.cap), qs: routes.map((rt, i) => ({ type: 'match', prompt: rt, answer: order[i], ev: rt })) },
        { type: 'notes', title: 'Notes', instr: NOTES_INSTR, qs: [
          gap('Changes start on', startD.a, { ev: startD.d }), gap('New single fare: £____', [fareS, '£' + fareS], { ev: fareS }), gap('Name of app', app), gap('Day tickets: price will stay the ____', 'same'),
        ] },
      ],
    };
  });

  // fix MCQs whose answer was given as null (find index by evidence text)
  function finalize(part) {
    for (const gr of part.groups) for (const q of gr.qs) {
      if (q.type === 'mcq' && q.answer == null) {
        const i = q.options.findIndex((o) => o.toLowerCase().includes(String(q.ev).toLowerCase()) || String(q.ev).toLowerCase().includes(o.toLowerCase().split(' ').slice(0, 2).join(' ')));
        q.answer = i < 0 ? 0 : i;
      }
    }
    return part;
  }

  LG.P1_COUNT = P1.length;
  LG.P2_COUNT = P2.length;
  LG.part1 = (tpl, seed) => Object.assign(finalize(P1[tpl % P1.length](U.rng('p1:' + tpl + ':' + seed))), { kind: 'p1' });
  LG.part2 = (tpl, seed) => Object.assign(finalize(P2[tpl % P2.length](U.rng('p2:' + tpl + ':' + seed))), { kind: 'p2' });
  LG.p1Name = (tpl) => ['Hotel booking', 'Gym membership', 'Library registration', 'Evening course', 'Lost property', 'Flat rental', 'Car hire', 'Party booking', 'Job agency', 'Medical centre', 'Cycle tour', 'Furniture delivery'][tpl % P1.length];
  LG.p2Name = (tpl) => ['Museum information', 'Festival programme', 'Sports centre induction', 'New city park', 'Volunteer briefing', 'Campus tour', 'Resort activities', 'Bus service changes'][tpl % P2.length];

  // ---------- dictation drills ----------
  LG.dictation = (seed) => {
    const r = U.rng('dict:' + seed);
    const items = [];
    const kinds = r.shuffle(['name', 'phone', 'postcode', 'date', 'price', 'time', 'street', 'name', 'number', 'order']);
    kinds.slice(0, 8).forEach((k, i) => {
      const n = i + 1;
      if (k === 'name') { const s = r.pick(SUR); const sp = spell(s); items.push({ t: 'Number ' + n + '. The surname is ' + s + '. ' + sp.display + '.', say: 'Number ' + n + '. The surname is ' + s + '. ' + sp.speech + '.', q: gap(n + '. Surname', s) }); }
      else if (k === 'phone') { const p = phone(r); items.push({ t: 'Number ' + n + '. The phone number is ' + p.d + '.', say: 'Number ' + n + '. The phone number is ' + p.s + '.', q: gap(n + '. Phone number', p.a, { limit: 0, ev: p.d }) }); }
      else if (k === 'postcode') { const p = postcode(r); items.push({ t: 'Number ' + n + '. The postcode is ' + p.d + '.', say: 'Number ' + n + '. The postcode is ' + p.s + '.', q: gap(n + '. Postcode', p.a, { limit: 0, ev: p.d }) }); }
      else if (k === 'date') { const d = date(r); items.push({ t: 'Number ' + n + '. The date is ' + d.d + '.', say: 'Number ' + n + '. The date is ' + d.s + '.', q: gap(n + '. Date', d.a, { ev: d.d }) }); }
      else if (k === 'price') { const p = money(r.int(12, 480)); items.push({ t: 'Number ' + n + '. The price is ' + p.d + '.', say: 'Number ' + n + '. The price is ' + p.s + '.', q: gap(n + '. Price: £____', p.a, { ev: p.d }) }); }
      else if (k === 'time') { const t = time(r.int(1, 11), r.pick([0, 15, 30, 45]), r.chance(0.5)); items.push({ t: 'Number ' + n + '. The appointment is at ' + t.d + '.', say: 'Number ' + n + '. The appointment is at ' + t.s + '.', q: gap(n + '. Time', t.a, { ev: t.d }) }); }
      else if (k === 'street') { const s = r.pick(STREET); const sp = spell(s); items.push({ t: 'Number ' + n + '. The street is ' + s + ' Road. ' + sp.display + '.', say: 'Number ' + n + '. The street is ' + s + ' Road. ' + sp.speech + '.', q: gap(n + '. ____ Road', s) }); }
      else if (k === 'number') { const v = r.pick([13, 14, 15, 16, 17, 18, 19, 30, 40, 50, 60, 70, 80, 90]); items.push({ t: 'Number ' + n + '. There are ' + U.numWord(v) + ' students in the class.', q: gap(n + '. Number of students', [String(v), U.numWord(v)], { ev: U.numWord(v) + ' students' }) }); }
      else { const L1 = 'ABCDEFGHKLMNPRSTW'; const o = L1[r.int(0, 16)] + L1[r.int(0, 16)] + r.int(100, 999); items.push({ t: 'Number ' + n + '. The reference code is ' + o + '.', say: 'Number ' + n + '. The reference code is ' + speakChars(o) + '.', q: gap(n + '. Reference code', o, { limit: 0 }) }); }
    });
    return {
      kind: 'dict', title: 'Dictation drill', context: 'You will hear eight short items: names, numbers, codes, dates and prices. Write each one exactly.',
      speakers: { A: { name: 'Speaker', g: r.chance(0.5) ? 'f' : 'm' } },
      lines: items.map((it) => L('A', it.t, it.say)),
      groups: [{ type: 'notes', title: 'Write what you hear', instr: 'Write ONE WORD AND/OR A NUMBER (codes and phone numbers count as one answer).', qs: items.map((it) => Object.assign(it.q, { label: it.q.label.replace(/^\d+\.\s*/, '') })) }],
    };
  };
})();
