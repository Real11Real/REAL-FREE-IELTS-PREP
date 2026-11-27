/* REAL IELTS — automatic writing (and speech transcript) analyzer.
 * Detects grammar, spelling, vocabulary, punctuation and task issues with character offsets,
 * estimates the four IELTS criteria and produces actionable tips.
 * NOTE: scores are automated estimates designed for practice feedback, not official IELTS marks. */
(function () {
  'use strict';
  const RI = window.RI;
  const U = RI.util;
  const WA = (RI.wa = {});

  // ---------------- dictionary ----------------
  let DICT = null, RANK = null;
  function buildDict() {
    if (DICT || !RI.data.spellTiers) return !!DICT;
    DICT = new Set(); RANK = new Map();
    RI.data.spellTiers.forEach((tier, ti) => tier.split(' ').forEach((w) => { if (w) { DICT.add(w); if (!RANK.has(w)) RANK.set(w, ti); } }));
    (RI.data.vocab || []).forEach((e) => e[0].toLowerCase().split(/[\s-]+/).forEach((w) => DICT.add(w)));
    return true;
  }
  WA.loadDictSync = buildDict;
  WA.dictReady = () => !!DICT;
  let loading = null;
  WA.ensureDict = () => {
    if (buildDict()) return Promise.resolve(true);
    if (loading) return loading;
    loading = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'assets/js/data/spell-dict.js';
      s.onload = () => resolve(buildDict());
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
    return loading;
  };

  const MISSPELL = { goverment: 'government', enviroment: 'environment', enviromental: 'environmental', accomodation: 'accommodation', beleive: 'believe', recieve: 'receive', wich: 'which', untill: 'until', becuase: 'because', beacuse: 'because', definately: 'definitely', seperate: 'separate', occured: 'occurred', begining: 'beginning', buisness: 'business', sucess: 'success', succesful: 'successful', successfull: 'successful', arguement: 'argument', tommorow: 'tomorrow', neccessary: 'necessary', necesary: 'necessary', embarassed: 'embarrassed', foriegn: 'foreign', existance: 'existence', independant: 'independent', wether: 'whether', alot: 'a lot', thier: 'their', truely: 'truly', finaly: 'finally', studing: 'studying', developement: 'development', adress: 'address', comittee: 'committee', occurence: 'occurrence', publically: 'publicly', refered: 'referred', relevent: 'relevant', responsability: 'responsibility', prefered: 'preferred', writting: 'writing', critisism: 'criticism', oppurtunity: 'opportunity', oportunity: 'opportunity', knowlege: 'knowledge', socitey: 'society', sociaty: 'society', technolgy: 'technology', tecnology: 'technology', advertisment: 'advertisement', benifit: 'benefit', benefitial: 'beneficial', concious: 'conscious', curiousity: 'curiosity', dissapear: 'disappear', dissapoint: 'disappoint', enviornment: 'environment', grammer: 'grammar', happend: 'happened', immediatly: 'immediately', importent: 'important', intrested: 'interested', lenght: 'length', libary: 'library', mantain: 'maintain', mentaly: 'mentally', noticable: 'noticeable', ocasion: 'occasion', percentege: 'percentage', persue: 'pursue', posession: 'possession', recomend: 'recommend', reccomend: 'recommend', resturant: 'restaurant', rythm: 'rhythm', shcool: 'school', similiar: 'similar', strenght: 'strength', suprise: 'surprise', tradditional: 'traditional', unfortunatly: 'unfortunately', usefull: 'useful', vehical: 'vehicle', wheather: 'weather', yeild: 'yield', populer: 'popular', problme: 'problem', peopel: 'people', poeple: 'people', becasue: 'because', diffrent: 'different', diferent: 'different', developped: 'developed', countrys: 'countries', citys: 'cities', studys: 'studies', familys: 'families', economicaly: 'economically', basicly: 'basically', especialy: 'especially', generaly: 'generally', realy: 'really' };

  function edits1(w) {
    const L = 'abcdefghijklmnopqrstuvwxyz', out = new Set();
    for (let i = 0; i <= w.length; i++) {
      const a = w.slice(0, i), b = w.slice(i);
      if (b) out.add(a + b.slice(1));
      if (b.length > 1) out.add(a + b[1] + b[0] + b.slice(2));
      for (const c of L) { if (b) out.add(a + c + b.slice(1)); out.add(a + c + b); }
    }
    return out;
  }
  function suggest(w) {
    if (MISSPELL[w]) return [MISSPELL[w]];
    if (!DICT) return [];
    const c = [...edits1(w)].filter((x) => DICT.has(x));
    c.sort((a, b) => (RANK.get(a) ?? 9) - (RANK.get(b) ?? 9));
    if (c.length) return c.slice(0, 3);
    if (w.length > 5) {
      const c2 = new Set();
      for (const e of edits1(w)) for (const e2 of edits1(e)) if (DICT.has(e2)) { c2.add(e2); if (c2.size > 30) break; }
      return [...c2].sort((a, b) => (RANK.get(a) ?? 9) - (RANK.get(b) ?? 9) || Math.abs(a.length - w.length) - Math.abs(b.length - w.length)).slice(0, 3);
    }
    return [];
  }

  // ---------------- word lists ----------------
  const STOP = new Set('a an the and or but if of to in on at for with by from as is are was were be been being it its this that these those there their they them he she his her we our you your i me my not no so than then also can could should would will may might must do does did have has had which who whom whose what when where why how all any some more most many much such very into about over after before between through during out up down off just only both each other own same too few while because although though however therefore moreover furthermore'.split(' '));
  const LINKERS = {
    addition: ['moreover', 'furthermore', 'in addition', 'additionally', 'what is more', 'besides', 'also', 'as well as', 'not only'],
    contrast: ['however', 'nevertheless', 'nonetheless', 'on the other hand', 'in contrast', 'by contrast', 'whereas', 'while', 'although', 'though', 'despite', 'in spite of', 'conversely', 'yet', 'on the contrary', 'even though'],
    cause: ['because', 'since', 'due to', 'owing to', 'as a result', 'consequently', 'therefore', 'thus', 'hence', 'accordingly', 'for this reason', 'so that', 'in order to', 'leads to', 'results in'],
    example: ['for example', 'for instance', 'such as', 'in particular', 'a case in point', 'namely', 'to illustrate'],
    sequence: ['firstly', 'secondly', 'thirdly', 'finally', 'first of all', 'to begin with', 'subsequently', 'meanwhile', 'then', 'next', 'lastly', 'after that'],
    conclusion: ['in conclusion', 'to conclude', 'to sum up', 'overall', 'in summary', 'all things considered', 'on balance', 'ultimately'],
    opinion: ['in my opinion', 'i believe', 'i strongly believe', 'i firmly believe', 'i would argue', 'i agree', 'i disagree', 'from my perspective', 'in my view', 'i am convinced', 'it seems to me', 'personally'],
  };
  const ADV_LINKERS = new Set(['moreover', 'furthermore', 'in addition', 'additionally', 'what is more', 'nevertheless', 'nonetheless', 'in contrast', 'by contrast', 'whereas', 'conversely', 'on the contrary', 'even though', 'despite', 'in spite of', 'due to', 'owing to', 'as a result', 'consequently', 'therefore', 'thus', 'hence', 'accordingly', 'for this reason', 'for instance', 'a case in point', 'to illustrate', 'in particular', 'namely', 'subsequently', 'meanwhile', 'to conclude', 'in summary', 'all things considered', 'on balance', 'ultimately', 'although', 'on the other hand', 'leads to', 'results in', 'in order to', 'so that']);
  const ALL_LINKERS = Object.values(LINKERS).flat().filter((l) => !['also', 'then', 'yet', 'next', 'while', 'since', 'though'].includes(l) || true);
  const SYN = { important: 'crucial, vital, significant, essential', good: 'beneficial, positive, advantageous', bad: 'harmful, detrimental, negative', big: 'substantial, considerable, significant', problem: 'issue, challenge, difficulty', people: 'individuals, citizens, the public', think: 'believe, argue, consider', show: 'illustrate, demonstrate, indicate', increase: 'rise, grow, climb', decrease: 'decline, fall, drop', help: 'assist, support, enable', many: 'numerous, a large number of', use: 'utilise, employ, rely on', get: 'obtain, gain, acquire', make: 'create, produce, generate', change: 'shift, transformation, alteration', way: 'method, approach, means', thing: 'aspect, factor, element', society: 'the community, the public', government: 'the authorities, the state', money: 'funding, finances, resources', children: 'young people, youngsters, minors', job: 'occupation, profession, career', time: 'period, era, duration' };
  const INFORMAL = [
    ['kids', 'children'], ['kid', 'child'], ['stuff', 'things / items / materials'], ['gonna', 'going to'], ['wanna', 'want to'], ['gotta', 'have to'], ['ok', 'acceptable'], ['okay', 'acceptable'], ['cool', 'impressive / appealing'], ['awesome', 'excellent / remarkable'], ['guys', 'people'], ['lots of', 'numerous / a large number of'], ['a lot of', 'a significant number of / a great deal of'], ['totally', 'completely / entirely'], ['basically', 'essentially'], ['pretty much', 'almost / largely'], ['kind of', 'somewhat'], ['sort of', 'somewhat'], ['anyway', 'in any case'], ['huge', 'substantial / enormous'], ['really', '(remove or use "extremely")'], ['nowadays', 'today / in the modern era'], ['get rid of', 'eliminate / remove'], ['find out', 'discover / determine'], ['look into', 'investigate'], ['put up with', 'tolerate'], ['come up with', 'devise / propose'], ['cut down on', 'reduce'],
  ];
  const CONTRACTIONS = { "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'cannot', "won't": 'will not', "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not', "hasn't": 'has not', "haven't": 'have not', "hadn't": 'had not', "wouldn't": 'would not', "shouldn't": 'should not', "couldn't": 'could not', "it's": 'it is', "that's": 'that is', "there's": 'there is', "they're": 'they are', "we're": 'we are', "you're": 'you are', "i'm": 'I am', "i've": 'I have', "we've": 'we have', "they've": 'they have', "i'd": 'I would', "i'll": 'I will', "we'll": 'we will', "they'll": 'they will', "let's": 'let us', "what's": 'what is', "who's": 'who is', "he's": 'he is', "she's": 'she is' };
  const ED_BASE = new Set(['need', 'feed', 'bleed', 'speed', 'proceed', 'exceed', 'succeed', 'breed', 'seed', 'shed', 'wed', 'embed', 'bed', 'red', 'heed', 'weed', 'shred', 'spread']);
  const ING_NOUN = new Set(['nothing', 'something', 'anything', 'everything', 'thing', 'things', 'king', 'ring', 'bring', 'spring', 'string', 'swing', 'sing', 'sting', 'wing', 'morning', 'evening', 'ceiling', 'during']);

  // ---------------- rules ----------------
  // r: [regex, type, message, fix(m) => suggestion, tip, test(m, text) => boolean (optional)]
  const before = (text, idx, n) => text.slice(Math.max(0, idx - (n || 40)), idx).toLowerCase();
  const prevWord = (text, idx) => { const m = /([a-z']+)\W*$/i.exec(text.slice(Math.max(0, idx - 30), idx)); return m ? m[1].toLowerCase() : ''; };
  const keepCase = (orig, rep) => (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase() ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep);
  const vowelSound = (w) => {
    w = w.toLowerCase();
    if (/^(hour|honest|honour|honor|heir|herb)/.test(w)) return true;
    if (/^(uni|use|usu|uti|ure|eu|ewe|one|once|ufo|uk\b|u\.)/.test(w)) return false;
    return /^[aeiou]/.test(w);
  };
  const RULES = [
    [/\b(informations|advices|equipments|furnitures|knowledges|evidences|luggages|baggages|homeworks|feedbacks|moneys|traffics|pollutions|accommodations)\b/gi, 'grammar', 'Uncountable noun used in the plural', (m) => m[1].replace(/s$/i, ''), 'Uncountable nouns (information, advice, equipment, knowledge…) never take -s.'],
    [/\b(peoples|childrens|womens|mens)\b/gi, 'grammar', 'Irregular plural with an extra -s', (m) => m[1].replace(/s$/i, ''), '"People", "children", "women" and "men" are already plural.'],
    [/\b(the|many|some|these|those|recent|several|new|various|numerous|scientific)\s+researches\b/gi, 'grammar', '"Research" is uncountable', (m) => m[1] + ' research', 'Say "research shows" or "studies show".'],
    [/\b(many|several|a few|few|a number of)\s+(information|advice|equipment|furniture|knowledge|evidence|research|money|traffic|homework|pollution|luggage)\b/gi, 'grammar', 'Countable quantifier with an uncountable noun', (m) => 'much / a great deal of ' + m[2], 'Use "much / a great deal of / a large amount of" with uncountable nouns.'],
    [/\bless\s+(people|students|cars|jobs|children|countries|workers|opportunities|problems|hours|employees|tourists|vehicles|houses|accidents|crimes|trees|books|teachers|doctors|patients|members|visitors|users|customers|families|women|men)\b/gi, 'grammar', '"Less" with a countable noun', (m) => 'fewer ' + m[1], '"Fewer" + countable plural; "less" + uncountable.'],
    [/\bmuch\s+(people|students|cars|countries|problems|children|things|jobs|ways|reasons|benefits|advantages|disadvantages)\b/gi, 'grammar', '"Much" with a countable noun', (m) => 'many ' + m[1], '"Many" + countable plural nouns.'],
    [/\bevery\s+(people|students|children|countries|citizens|individuals|parents|families)\b/gi, 'grammar', '"Every" needs a singular noun', (m) => 'every ' + ({ people: 'person', children: 'child', countries: 'country', families: 'family' }[m[1].toLowerCase()] || m[1].replace(/s$/i, '')), '"Every" is followed by a singular noun.'],
    [/\bone of the (?:(?:most|biggest|main|best|greatest|major|key|largest|worst|primary|leading|important|serious)\s+)?(reason|problem|issue|factor|cause|way|benefit|advantage|disadvantage|country|city|thing|example|solution|challenge|aspect|method|source|result|consequence|disease|person|place)\b(?!s)/gi, 'grammar', '"One of the" needs a plural noun', (m) => m[0] + 's', 'Pattern: one of the + plural noun.'],
    [/\b(discuss|discussed|discusses|discussing)\s+about\b/gi, 'grammar', '"Discuss" does not take "about"', (m) => m[1], 'Discuss + object (no preposition).'],
    [/\b(emphasi[sz]e|emphasi[sz]ed|emphasi[sz]es)\s+on\b/gi, 'grammar', '"Emphasise" does not take "on"', (m) => m[1], 'Emphasise + object; or "put emphasis on".'],
    [/\b(explain|explained|explains)\s+(me|him|her|us|them)\b/gi, 'grammar', 'Explain something TO someone', (m) => m[1] + ' to ' + m[2], 'Explain + thing + to + person.'],
    [/\b(depend|depends|depended|depending)\s+of\b/gi, 'grammar', 'Wrong preposition after "depend"', (m) => m[1] + ' on', 'depend ON'],
    [/\binterested\s+(on|for|about)\b/gi, 'grammar', 'Wrong preposition after "interested"', () => 'interested in', 'interested IN'],
    [/\bresponsible\s+of\b/gi, 'grammar', 'Wrong preposition after "responsible"', () => 'responsible for', 'responsible FOR'],
    [/\baddicted\s+(with|on)\b/gi, 'grammar', 'Wrong preposition after "addicted"', () => 'addicted to', 'addicted TO'],
    [/\bdespite\s+of\b/gi, 'grammar', '"Despite" never takes "of"', () => 'despite', 'Use "despite" or "in spite of".'],
    [/\bin spite\b(?!\s+of)/gi, 'grammar', '"In spite" needs "of"', () => 'in spite of', ''],
    [/\binvest(?:s|ed|ing)?\s+on\b/gi, 'grammar', 'Invest IN something', (m) => m[0].replace(/on$/i, 'in'), ''],
    [/\b(reach|reached|reaches|reaching)\s+to\b/gi, 'grammar', '"Reach" takes a direct object', (m) => m[1], 'Sales reached a peak (no "to").'],
    [/\baccording to me\b/gi, 'vocab', 'Unnatural phrase', () => 'in my opinion / in my view', '"According to" is used for sources, not yourself.'],
    [/\bin my opinion,?\s+i think\b/gi, 'style', 'Redundant opinion phrase', () => 'in my opinion', 'Use one opinion phrase, not two.'],
    [/\bmore\s+(better|worse|easier|bigger|cheaper|faster|healthier|larger|smaller|higher|lower|greater|happier|richer|poorer|older|younger|safer|stronger|weaker|longer|shorter)\b/gi, 'grammar', 'Double comparative', (m) => m[1], 'Do not use "more" with -er comparatives.'],
    [/\bmost\s+(best|worst|biggest|easiest|largest|highest|lowest|greatest|smallest)\b/gi, 'grammar', 'Double superlative', (m) => m[1], 'Do not use "most" with -est superlatives.'],
    [/\bthe most of\b/gi, 'grammar', 'Use "most" without "the" here', () => 'most', ''],
    [/\bmost of (people|students|children|countries|families|adults)\b/gi, 'grammar', '"Most of" needs "the"', (m) => 'most ' + m[1], '"Most people" (general) or "most of the people" (specific).'],
    [/\bsince\s+(\d+|two|three|four|five|six|seven|eight|nine|ten|many|several|a few)\s+(years|months|days|weeks|decades|centuries)\b/gi, 'grammar', '"Since" with a period of time', (m) => 'for ' + m[1] + ' ' + m[2], '"For" + period; "since" + point in time.'],
    [/\b(on the other side|in the other hand|at the other hand)\b/gi, 'vocab', 'Incorrect linking phrase', () => 'on the other hand', ''],
    [/\b(make|made|making|makes)\s+(a\s+)?research\b/gi, 'vocab', 'Wrong collocation', () => 'conduct / carry out research', 'We do / conduct / carry out research.'],
    [/\b(do|did|doing|does)\s+(a\s+)?mistakes?\b/gi, 'vocab', 'Wrong collocation', (m) => m[0].replace(/^(do|did|doing|does)/i, (v) => ({ do: 'make', did: 'made', doing: 'making', does: 'makes' }[v.toLowerCase()])), 'We MAKE mistakes.'],
    [/\b(make|made|making|makes)\s+(my|your|their|his|her|our)\s+homework\b/gi, 'vocab', 'Wrong collocation', (m) => 'do ' + m[2] + ' homework', 'We DO homework.'],
    [/\b(do|did|doing)\s+(an?\s+|more\s+)?efforts?\b/gi, 'vocab', 'Wrong collocation', () => 'make an effort / make more effort', 'We MAKE an effort.'],
    [/\b(take|took|taken)\s+an\s+action\b/gi, 'vocab', 'Wrong collocation', (m) => m[1] + ' action', 'The phrase is "take action".'],
    [/\b(people|children|students|teenagers|parents|citizens|individuals|they|we|you)\s+(is|was|has)\b/gi, 'grammar', 'Subject–verb agreement', (m) => m[1] + ' ' + ({ is: 'are', was: 'were', has: 'have' }[m[2].toLowerCase()]), 'Plural subjects take plural verbs.', (m, t) => !/(number|percentage|proportion|rate|one|each|none|group|majority|minority|amount|share|ratio) of\s*$/.test(before(t, m.index, 30).trim() + ' ') && !/(number|percentage|proportion|rate|one|each|none|group|majority|minority|amount|share|ratio) of$/.test(before(t, m.index, 30).trim())],
    [/\b(people|they|we|you|children|students|parents)\s+(thinks|believes|says|wants|needs|feels|knows|lives|works|prefers|spends)\b/gi, 'grammar', 'Subject–verb agreement', (m) => m[1] + ' ' + m[2].replace(/s$/i, ''), 'No -s after plural subjects.', (m, t) => !/(number|percentage|proportion|one|each|none|majority|amount) of$/.test(before(t, m.index, 30).trim())],
    [/\b(he|she|it)\s+(have|do|go|make|want|need|think|say|like|take|give|seem|become|mean|cause|lead|allow|provide|help)\b/gi, 'grammar', 'Missing third-person -s', (m) => m[1] + ' ' + ({ have: 'has', do: 'does', go: 'goes' }[m[2].toLowerCase()] || m[2] + 's'), 'He/she/it + verb-s in the present simple.', (m, t) => !['does', 'did', 'will', 'would', 'can', 'could', 'should', 'may', 'might', 'must', 'to', 'let', 'make', 'makes', 'made', 'help', 'helps', 'see', 'watch', 'hear', 'not', "doesn't", "didn't", "won't", "can't", 'shall', 'and', 'or'].includes(prevWord(t, m.index))],
    [/\b(the|this|that|each|every|a|an)\s+(country|government|society|person|student|city|company|world|economy|child|family|system|problem|population|graph|chart|number|figure|percentage|technology|internet|teacher|parent|individual)\s+(become|get|have|do|make|go|need|want|help|cause|lead|seem|play|give|take|provide|allow|show|increase|decrease|rise|fall|depend|mean|spend|pay|create|affect|benefit|reduce)\b/gi, 'grammar', 'Singular subject needs a verb with -s', (m) => m[1] + ' ' + m[2] + ' ' + ({ have: 'has', do: 'does', go: 'goes' }[m[3].toLowerCase()] || (/(s|sh|ch|x)$/.test(m[3]) ? m[3] + 'es' : /[^aeiou]y$/.test(m[3]) ? m[3].slice(0, -1) + 'ies' : m[3] + 's')), 'A singular noun subject takes verb + -s in the present simple.', (m, t) => !['to', 'will', 'would', 'can', 'could', 'should', 'may', 'might', 'must', 'does', 'did', 'let', 'make', 'help', 'that'].includes(prevWord(t, m.index)) && !/\b(of|for|with|by|to|in|on|from|about)$/.test(before(t, m.index, 12).trim())],
    [/\bthere\s+is\s+(many|several|a lot of|lots of|numerous|few|two|three|four|five|various|plenty of)\b/gi, 'grammar', '"There is" with a plural', (m) => 'there are ' + m[1], 'There are + plural noun.'],
    [/\b(\w+)\s+(?:is|are)\s+depend\b/gi, 'grammar', 'Wrong verb form', (m) => m[1] + ' depends / depend', '"Depend" is a verb: "it depends on".'],
    [/\b(i|we|they|you)\s+(am|are)\s+(not\s+)?agree\b/gi, 'grammar', '"Agree" is a verb', (m) => m[1] + ' ' + (m[3] ? 'do not agree' : 'agree'), 'I agree / I do not agree (no "am").'],
    [/\b(can|could|should|would|must|might|may|will)\s+to\s+(?!be able)([a-z]+)\b/gi, 'grammar', 'Modal verb + "to"', (m) => m[1] + ' ' + m[2], 'Modals are followed by the base verb (no "to").'],
    [/\b(can|could|should|would|must|might|may|will)\s+(has|is|was|does|goes|makes|wants|needs|gets|had|went|made|did|been|were)\b/gi, 'grammar', 'Modal + wrong verb form', (m) => m[1] + ' ' + ({ has: 'have', is: 'be', was: 'be', does: 'do', goes: 'go', makes: 'make', wants: 'want', needs: 'need', gets: 'get', had: 'have', went: 'go', made: 'make', did: 'do', been: 'be', were: 'be' }[m[2].toLowerCase()]), 'Modal + base verb.'],
    [/\b(can able to|can be able to)\b/gi, 'grammar', 'Incorrect modal structure', () => 'can / will be able to', ''],
    [/\b(will|must|should|would)\s+can\b/gi, 'grammar', 'Two modals together', (m) => m[1] + ' be able to', ''],
    [/\b(didn't|did not|doesn't|does not|don't|do not)\s+([a-z]+ed)\b/gi, 'grammar', 'Past form after do/does/did', (m) => m[1] + ' ' + m[2].replace(/ied$/, 'y').replace(/ed$/, ''), 'After do/does/did use the base verb.', (m) => !ED_BASE.has(m[2].toLowerCase())],
    [/\b(enjoy|enjoys|enjoyed|avoid|avoids|avoided|finish|finished|mind|risk|deny|denied|admit|admitted)\s+to\s+([a-z]+)\b/gi, 'grammar', 'Verb pattern: use -ing', (m) => m[1] + ' ' + m[2].replace(/e$/, '') + 'ing', 'enjoy / avoid / finish / mind + -ing.'],
    [/\b(want|wants|wanted|decide|decided|decides|hope|hopes|hoped|refuse|refused|promise|promised|afford|manage|managed|expect|expected)\s+([a-z]+ing)\b/gi, 'grammar', 'Verb pattern: use to + verb', (m) => m[1] + ' to ' + m[2].replace(/ing$/, ''), 'want / decide / hope / refuse + to-infinitive.', (m) => !ING_NOUN.has(m[2].toLowerCase())],
    [/\blook(?:ing|s|ed)?\s+forward\s+to\s+(see|hear|meet|work|receive|start|go|have|get|visit|study|travel|learn)\b/gi, 'grammar', '"Look forward to" + -ing', (m) => m[0].replace(/\w+$/, (w) => w.replace(/e$/, '') + 'ing'), '"To" is a preposition here.'],
    [/\b(make|makes|made|let|lets)\s+(\w+)\s+to\s+(be|do|feel|go|become|work|think|have|buy|spend)\b/gi, 'grammar', 'make/let + object + base verb', (m) => m[1] + ' ' + m[2] + ' ' + m[3], 'No "to" after make/let + object.'],
    [/\b(encourage|encourages|encouraged|allow|allows|allowed|enable|enables|enabled|force|forces|forced)\s+(people|them|us|students|children|citizens|him|her|me|individuals)\s+(?!to\b)(use|do|go|work|buy|study|be|take|spend|have|make|learn|stay)\b/gi, 'grammar', 'Verb + object + TO + verb', (m) => m[1] + ' ' + m[2] + ' to ' + m[3], 'encourage / allow / enable someone TO do.'],
    [/\b(an)\s+([a-z][\w-]*)/gi, 'grammar', 'Article: "an" before a consonant sound', (m) => 'a ' + m[2], 'Use "a" before consonant sounds (a university, a useful idea).', (m) => !vowelSound(m[2]) && m[2] !== m[2].toUpperCase()],
    [/\b(a)\s+([a-z][\w-]*)/gi, 'grammar', 'Article: "a" before a vowel sound', (m) => 'an ' + m[2], 'Use "an" before vowel sounds (an hour, an important issue).', (m, t) => vowelSound(m[2]) && m[2][0] === m[2][0].toLowerCase() && !['is', 'are', 'was', 'and', 'or', 'in', 'on', 'of', 'at', 'as', 'to'].includes(m[2].toLowerCase()) && !(m[1] === 'A' && !/(^|[.!?]\s+|\n\s*)$/.test(t.slice(Math.max(0, m.index - 3), m.index)))],
    [/\bvery\s+(unique|perfect|essential|vital|fundamental|excellent|crucial|enormous|unbelievable)\b/gi, 'vocab', '"Very" with an absolute/strong adjective', (m) => m[1] + ' / absolutely ' + m[1], 'Strong adjectives don\'t take "very".'],
    [/\bvery\s+very\b/gi, 'style', 'Repeated intensifier', () => 'extremely', ''],
    [/\bas a conclusion\b/gi, 'vocab', 'Unnatural phrase', () => 'in conclusion', ''],
    [/\b(for example|such as)\s+like\b/gi, 'grammar', 'Double example marker', (m) => m[1], 'Use "for example" OR "such as" OR "like".'],
    [/\bbecause of\s+(they|he|she|we|people|it)\s+(are|is|have|has|do|does|can|will|were|was)\b/gi, 'grammar', '"Because of" + clause', (m) => 'because ' + m[1] + ' ' + m[2], '"Because of" + noun; "because" + clause.'],
    [/\b(rised|arised)\b/gi, 'grammar', 'Irregular past tense', (m) => (m[1].toLowerCase() === 'rised' ? 'rose' : 'arose'), 'rise – rose – risen.'],
    [/\b(figure|number|percentage|proportion|amount|price|rate|sales|population|figures|numbers|prices|rates)\s+(raised)\b/gi, 'grammar', '"Raise" needs an object', (m) => m[1] + ' rose', 'For things that go up by themselves use "rose".'],
    [/\b(increased|increase|increases|rose|rise|rises|grew|climbed)\s+up\b/gi, 'style', 'Redundant "up"', (m) => m[1], '"Increase/rise" already mean go up.'],
    [/\b(decreased|decrease|decreases|fell|dropped|declined|drop|fall|decline)\s+down\b/gi, 'style', 'Redundant "down"', (m) => m[1], '"Decrease/fall" already mean go down.'],
    [/\bthe percent\b/gi, 'vocab', 'Use "percentage" with "the"', () => 'the percentage', ''],
    [/\b(\d+)\s*percents\b/gi, 'grammar', '"Percent" has no plural', (m) => m[1] + ' percent', ''],
    [/\bin\s+(\d{4})\s+year\b/gi, 'grammar', 'Unnatural year expression', (m) => 'in ' + m[1], ''],
    [/\bbetween\s+(\d{4})\s+to\s+(\d{4})\b/gi, 'grammar', '"Between … and …"', (m) => 'between ' + m[1] + ' and ' + m[2], ''],
    [/\bfrom\s+(\d{4})\s+and\s+(\d{4})\b/gi, 'grammar', '"From … to …"', (m) => 'from ' + m[1] + ' to ' + m[2], ''],
    [/\bthe number of\s+(money|water|time|energy|electricity|pollution|information|waste|traffic|food|rainfall)\b/gi, 'vocab', '"Number" with an uncountable noun', (m) => 'the amount of ' + m[1], '"Amount" for uncountable, "number" for countable.'],
    [/\bthe amount of\s+(people|students|cars|tourists|visitors|countries|workers|children|households|users|passengers|vehicles|books|employees)\b/gi, 'vocab', '"Amount" with a countable noun', (m) => 'the number of ' + m[1], '"Number" for countable nouns.'],
    [/\bin\s+(nowadays|these days)\b/gi, 'grammar', 'No "in" before "nowadays"', (m) => m[1], ''],
    [/\bcomprise(?:s|d)?\s+of\b/gi, 'grammar', '"Comprise" takes no "of"', () => 'comprise / consist of', ''],
    [/\b(don't|do not|doesn't|does not|didn't|did not|cannot|can't|won't|will not)\s+(?:\w+\s+)?(nothing|nobody|nowhere|no one)\b/gi, 'grammar', 'Double negative', (m) => m[0].replace(/nothing$/i, 'anything').replace(/nobody$/i, 'anybody').replace(/nowhere$/i, 'anywhere').replace(/no one$/i, 'anyone'), ''],
    [/\btheir\s+(is|are|was|were)\b/gi, 'spelling', 'their / there confusion', (m) => 'there ' + m[1], '"There is/are" — "their" is possessive.'],
    [/\bthere\s+(own|children|families|parents|lives|homes|jobs|education|health|money|friends)\b/gi, 'spelling', 'there / their confusion', (m) => 'their ' + m[1], '"Their" is the possessive form.'],
    [/\b(more|less|better|worse|bigger|higher|lower|greater|fewer|rather|larger|smaller|cheaper)\s+(?:\w+\s+)?then\b/gi, 'spelling', 'then / than confusion', (m) => m[0].replace(/then$/i, 'than'), 'Comparisons use "than".'],
    [/\b(an|the|a|positive|negative|significant|major|big|great|huge|adverse|harmful|serious|profound)\s+affect\b/gi, 'spelling', 'affect / effect confusion', (m) => m[1] + ' effect', '"Effect" is the noun.'],
    [/\b(will|can|may|could|might|would|does|did|not|also|directly|seriously|negatively|positively)\s+effect\b/gi, 'spelling', 'effect / affect confusion', (m) => m[1] + ' affect', '"Affect" is the verb.'],
    [/\b(to|will|can|may|might|could|would)\s+loose\b/gi, 'spelling', 'loose / lose confusion', (m) => m[1] + ' lose', '"Lose" is the verb.'],
    [/\bit's\s+(own)\b/gi, 'spelling', "it's / its confusion", () => 'its own', '"Its" (possessive) has no apostrophe.'],
    [/\bwho's\s+(parents|children|job|house|family|name|life|lives|work)\b/gi, 'spelling', "who's / whose confusion", (m) => 'whose ' + m[1], ''],
    [/\b(\w+)\s+\1\b/gi, 'grammar', 'Repeated word', (m) => m[1], '', (m) => !['had', 'that', 'is'].includes(m[1].toLowerCase()) && !/^\d+$/.test(m[1])],
    [/\b(the society)\b(?!\s+(of|that|which|in|where|we|they|as))/gi, 'vocab', 'Usually no article with "society" in general', () => 'society', 'Use "society" without "the" when speaking generally.'],
    [/\b(at the end),\s/g, 'vocab', '"At the end" means at the final point of something', () => 'In the end / Finally', 'Use "In the end" or "Finally" to mean eventually.', (m, t) => /(^|[.!?]\s+)$/.test(t.slice(0, m.index))],
    [/\b(the nature)\b(?!\s+(of|that|which))/gi, 'vocab', 'Usually no article with "nature" in general', () => 'nature', ''],
  ];
  const PUNCT_RULES = [
    [/ \b(i)\b /g, 'punct', 'Lower-case "i"', () => 'I', 'The pronoun "I" is always a capital letter.', null, 1],
    [/\s+([,.;:!?])(?!\d)/g, 'punct', 'Space before punctuation', (m) => m[1], ''],
    [/([,;:])(?=[A-Za-z])/g, 'punct', 'Missing space after punctuation', (m) => m[1] + ' ', ''],
    [/(^|[.!?]\s+|\n\s*)(However|Moreover|Furthermore|Therefore|Nevertheless|Nonetheless|In addition|For example|For instance|On the other hand|In conclusion|To conclude|To sum up|Overall|Firstly|Secondly|Thirdly|Finally|Consequently|Additionally|In contrast|As a result)\s+(?=[a-z])/g, 'punct', 'Missing comma after a linking phrase', (m) => m[2] + ',', 'Put a comma after sentence-initial linkers.', null, 2],
    [/(^|[.!?]\s+|\n\s*)([a-z])/g, 'punct', 'Sentence should start with a capital letter', (m) => m[2].toUpperCase(), '', (m, t) => !/(e\.g|i\.e|etc|vs|approx|no|p)\.\s*$/i.test(t.slice(Math.max(0, m.index - 8), m.index + m[1].length)), 2],
    [/[a-z]\s+(however)\s+[a-z]/g, 'punct', '"However" between two clauses needs punctuation', () => '; however,', 'Use "…; however, …" or start a new sentence.', null, 1],
  ];

  // ---------------- analysis ----------------
  const sentencesOf = (text) => {
    const out = [];
    const re = /[^.!?\n]+[.!?]*/g; let m;
    while ((m = re.exec(text))) { const s = m[0].trim(); if (U.wordCount(s) > 0) out.push({ text: s, start: m.index + m[0].indexOf(s) }); }
    return out;
  };
  function mattr(tokens, win) {
    win = win || 50;
    if (tokens.length < 5) return 0;
    if (tokens.length <= win) return new Set(tokens).size / tokens.length;
    let sum = 0, n = 0;
    for (let i = 0; i + win <= tokens.length; i += 5) { sum += new Set(tokens.slice(i, i + win)).size / win; n++; }
    return sum / n;
  }
  let ACADEMIC = null, ADV = null;
  function vocabSets() {
    if (ACADEMIC) return;
    ACADEMIC = new Set(); ADV = new Set();
    (RI.data.vocab || []).forEach((e) => { const w = e[0].toLowerCase(); ACADEMIC.add(w); if (e[6] >= 2) ADV.add(w); });
  }
  const stem = (w) => w.toLowerCase().replace(/(ies|es|s|ed|ing|ly)$/, '').slice(0, 7);

  WA.analyze = (text, opts) => {
    opts = opts || {};
    vocabSets();
    const speech = !!opts.speech;
    const task = opts.task || 2;
    const min = opts.min || (task === 1 ? 150 : 250);
    text = String(text || '').replace(/\r/g, '');
    const lower = text.toLowerCase();
    const tokens = (lower.match(/[a-z]+(?:'[a-z]+)?/g) || []);
    const wc = U.wordCount(text);
    const paras = speech ? [text] : text.split(/\n\s*\n|\n/).map((p) => p.trim()).filter((p) => U.wordCount(p) > 0);
    const sents = sentencesOf(text);
    const issues = [];
    const add = (start, end, type, msg, fix, tip, sev) => {
      if (start >= 0 && issues.some((i) => i.start >= 0 && start < i.end && end > i.start)) return;
      issues.push({ start, end, text: start >= 0 ? text.slice(start, end) : '', type, msg, fix: fix || '', tip: tip || '', sev: sev || 2 });
    };
    // grammar/vocab rules
    const rules = speech ? RULES.filter((r) => !/Article/.test(r[2])) : RULES.concat(PUNCT_RULES);
    for (const [re, type, msg, fix, tip, test, grp] of rules) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        if (m[0].length === 0) { re.lastIndex++; continue; }
        if (test && !test(m, text)) continue;
        let start = m.index, end = m.index + m[0].length;
        if (grp) { const off = m[0].indexOf(m[grp], grp === 2 ? m[1].length : 0); start = m.index + off; end = start + m[grp].length; }
        let fx = '';
        try { fx = typeof fix === 'function' ? fix(m) : fix; } catch (e) { fx = ''; }
        if (fx && !grp) fx = keepCase(m[0], fx);
        add(start, end, type, msg, fx, tip);
      }
    }
    // although…but, because…so (per sentence)
    for (const s of sents) {
      const sl = s.text.toLowerCase();
      if (/\b(although|though)\b/.test(sl) && /\bbut\b/.test(sl) && sl.indexOf('but') > sl.search(/\b(although|though)\b/)) { const i = s.start + sl.indexOf('but'); add(i, i + 3, 'grammar', '"Although" and "but" in one sentence', '(delete "but")', 'Use either "although" or "but", not both.'); }
      if (/\bbecause\b[^.]*,\s*so\b/.test(sl)) { const i = s.start + sl.search(/,\s*so\b/) + 1; add(i, i + 3, 'grammar', '"Because" and "so" in one sentence', '(delete "so")', 'Use either "because" or "so", not both.'); }
      const sw = U.wordCount(s.text);
      if (!speech && sw > 45) add(s.start, s.start + Math.min(s.text.length, 60), 'style', 'Very long sentence (' + sw + ' words)', 'Split into two sentences', 'Long sentences reduce clarity and increase errors.', 1);
      if (!speech && sw < 4 && !/^(overall|in conclusion|to conclude|to sum up)/i.test(s.text)) add(s.start, s.start + s.text.length, 'grammar', 'Possible sentence fragment', 'Make it a complete sentence', 'Every sentence needs a subject and a main verb.', 1);
      if (!speech && /^(because|although|while|whereas|since)\b/i.test(s.text) && !/,/.test(s.text)) add(s.start, s.start + s.text.split(' ')[0].length, 'grammar', 'Fragment: dependent clause without a main clause', 'Add a main clause after a comma', 'E.g. "Because prices rose, demand fell."');
    }
    // contractions & informal
    const cre = /\b([a-z]+(?:n't|'re|'m|'ve|'ll|'d|'s))\b/gi; let cm;
    const tnorm = text.replace(/’/g, "'");
    if (!speech) while ((cm = cre.exec(tnorm))) { const k = cm[1].toLowerCase(); if (CONTRACTIONS[k]) add(cm.index, cm.index + cm[1].length, 'style', 'Contraction in formal writing', keepCase(cm[1], CONTRACTIONS[k]), 'Write contractions in full in academic writing.', 1); }
    let informalCount = 0;
    if (!speech) for (const [w, rep] of INFORMAL) {
      const re = new RegExp('\\b' + w.replace(/ /g, '\\s+') + '\\b', 'gi'); let m; let c = 0;
      while ((m = re.exec(text))) { c++; if (w === 'nowadays' && c < 2) continue; add(m.index, m.index + m[0].length, 'vocab', w === 'nowadays' ? '"Nowadays" overused' : 'Informal word', rep, 'Choose a more academic alternative.', 1); informalCount++; }
    }
    // spelling
    let spellErr = 0;
    const proper = new Set();
    ((String(opts.prompt || '') + ' ' + (opts.keywords || []).join(' ')).match(/[A-Za-z]+/g) || []).forEach((w) => proper.add(w.toLowerCase()));
    { const pr = /([^.!?\n]\s+)([A-Z][a-z]+)/g; let pm; while ((pm = pr.exec(text))) proper.add(pm[2].toLowerCase()); }
    if (DICT) {
      const wre = /[A-Za-z]+(?:['’][A-Za-z]+)?/g; let m;
      while ((m = wre.exec(text))) {
        const w = m[0];
        if (w.length < 2) continue;
        const lw = w.toLowerCase().replace(/’/g, "'");
        const base = lw.replace(/'s$/, '').replace(/s'$/, 's');
        if (DICT.has(lw) || DICT.has(base) || (proper.has(lw) && !MISSPELL[lw])) continue;
        if (/[A-Z]/.test(w.slice(1))) continue; // acronyms / camelCase
        const sentStart = /(^|[.!?]\s+|\n\s*)$/.test(text.slice(Math.max(0, m.index - 3), m.index)) || m.index === 0;
        if (w[0] === w[0].toUpperCase() && !sentStart && !MISSPELL[lw]) continue; // proper noun
        if (/^(ielts|covid|wifi|app|apps|email|emails|online|ok)$/.test(lw)) continue;
        const sug = suggest(lw);
        if (!sug.length && w[0] === w[0].toUpperCase()) continue;
        spellErr++;
        add(m.index, m.index + w.length, 'spelling', 'Spelling mistake', sug.length ? sug.map((s) => keepCase(w, s)).join(' / ') : '(check spelling)', 'Misspellings lower your Lexical Resource score.');
      }
    } else {
      const wre = /[A-Za-z]+/g; let m;
      while ((m = wre.exec(text))) { const lw = m[0].toLowerCase(); if (MISSPELL[lw]) { spellErr++; add(m.index, m.index + m[0].length, 'spelling', 'Spelling mistake', keepCase(m[0], MISSPELL[lw]), ''); } }
    }
    // repetition
    const promptStems = new Set((String(opts.prompt || '').toLowerCase().match(/[a-z]+/g) || []).filter((w) => !STOP.has(w)).map(stem));
    const freq = {};
    const wre2 = /[A-Za-z]+/g; let wm;
    while ((wm = wre2.exec(text))) {
      const w = wm[0].toLowerCase();
      if (STOP.has(w) || w.length < 4) continue;
      (freq[w] = freq[w] || []).push(wm.index);
    }
    let repeatIssues = 0;
    const repLimit = task === 1 ? 5 : 4;
    for (const w in freq) {
      if (freq[w].length >= repLimit && !promptStems.has(stem(w)) && !(opts.keywords || []).some((k) => k.includes(w))) {
        const syn = SYN[w] || (() => { const v = (RI.data.vocab || []).find((e) => e[0].toLowerCase() === w); return v && v[4] ? v[4].split('|').slice(0, 3).join(', ') : ''; })();
        const idx = freq[w][repLimit - 1];
        add(idx, idx + w.length, 'vocab', '"' + w + '" used ' + freq[w].length + ' times', syn ? 'Try: ' + syn : 'Use a synonym or pronoun', 'Repetition limits Lexical Resource. Vary your vocabulary.', 1);
        repeatIssues++;
      }
    }
    // linkers
    const linkFound = new Set();
    let initialLinks = 0;
    for (const cat in LINKERS) for (const l of LINKERS[cat]) if (new RegExp('\\b' + l.replace(/ /g, '\\s+') + '\\b', 'i').test(text)) linkFound.add(l);
    for (const s of sents) if (ALL_LINKERS.some((l) => s.text.toLowerCase().startsWith(l + ' ') || s.text.toLowerCase().startsWith(l + ','))) initialLinks++;
    const linkCats = Object.keys(LINKERS).filter((c) => LINKERS[c].some((l) => linkFound.has(l)));
    // structures
    const complexS = sents.filter((s) => /\b(which|who|whom|whose|although|though|whereas|while|if|unless|because|since|when|so that|in order to|despite|even though|as long as|provided that)\b/i.test(s.text) || /^[A-Z][a-z]+ing\b/.test(s.text)).length;
    const passive = /\b(is|are|was|were|be|been|being)\s+(\w+ed|built|made|given|taken|seen|known|shown|done|grown|held|paid|sold|thought|found|brought|taught|written|chosen|spent)\b/i.test(text);
    const conditional = /\bif\b/i.test(text);
    const relative = /\b(which|who|whose|whom)\b/i.test(text);
    const sLens = sents.map((s) => U.wordCount(s.text));
    const avgS = sLens.length ? U.avg(sLens) : 0;
    const sd = sLens.length > 1 ? Math.sqrt(U.avg(sLens.map((x) => (x - avgS) * (x - avgS)))) : 0;
    const contentTokens = tokens.filter((t) => !STOP.has(t));
    const academic = contentTokens.filter((t) => ACADEMIC.has(t)).length;
    const advanced = new Set(contentTokens.filter((t) => ADV.has(t) || t.length >= 11)).size;
    const lexDiv = mattr(tokens);
    const grammarErr = issues.filter((i) => i.type === 'grammar').length;
    const punctErr = issues.filter((i) => i.type === 'punct').length;
    const per100 = (n) => (wc ? (n * 100) / wc : 0);

    // task checks
    const P = String(opts.prompt || '').toLowerCase();
    const hasConclusion = /\b(in conclusion|to conclude|to sum up|in summary|all things considered|on balance|overall,? (i|it)|to summarise|to summarize)\b/i.test(text);
    const hasPosition = /\b(i (strongly |firmly |completely |partly |partially |personally )?(believe|agree|disagree|think|feel|would argue|am convinced|support|oppose)|in my (opinion|view)|from my (perspective|point of view)|my (own )?view is|personally,)\b/i.test(text);
    const hasExample = /\b(for example|for instance|such as|e\.g\.|a case in point|to illustrate|in [A-Z][a-z]+,)\b/.test(text) || /\b(for example|for instance|such as)\b/i.test(text);
    const hasOverview = /\b(overall|in general|it is clear that|it can be seen that|generally|the most (noticeable|striking|significant)|clearly,)\b/i.test(text);
    const numbers = (text.match(/\d+(?:[.,]\d+)?\s*(%|percent|per cent)?/g) || []).length;
    const opinionT1 = /\b(i think|i believe|in my opinion|i feel)\b/i.test(text);
    const promptWords = [...new Set((P.match(/[a-z]+/g) || []).filter((w) => w.length > 3 && !STOP.has(w) && !/^(agree|disagree|extent|discuss|views|opinion|give|reasons|answer|include|relevant|examples|knowledge|experience|write|least|words|both|your|some|others|people|think|believe|while|outweigh|advantages|disadvantages|development|what|causes|problem|solve|done|below|shows|information|selecting|reporting|main|features|make|comparisons|where|summarise)$/.test(w)))];
    const covered = promptWords.filter((w) => tokens.some((t) => stem(t) === stem(w))).length;
    const relevance = promptWords.length ? covered / promptWords.length : 1;
    const kw = (opts.keywords || []).filter(Boolean);
    const kwCov = kw.length ? kw.filter((k) => lower.includes(k.split(' ')[0].toLowerCase())).length / kw.length : 1;
    // copied prompt (6-gram overlap)
    const grams = (s) => { const t = (s.toLowerCase().match(/[a-z']+/g) || []); const g = new Set(); for (let i = 0; i + 6 <= t.length; i++) g.add(t.slice(i, i + 6).join(' ')); return g; };
    const pg = grams(P);
    let copied = 0; for (const g of grams(text)) if (pg.has(g)) copied++;
    const taskIssue = (msg, fix, tip) => add(-1, -1, 'task', msg, fix, tip, 3);
    if (!speech) {
      if (wc < min) taskIssue('Under the word limit (' + wc + '/' + min + ' words)', 'Write at least ' + min + ' words', 'Short answers are penalised in Task ' + (task === 1 ? 'Achievement' : 'Response') + '.');
      if (copied >= 3) taskIssue('Large parts of the question are copied', 'Paraphrase the question in your own words', 'Copied words are not counted and lower your score.');
      if (task === 2) {
        if (!hasConclusion && wc > 80) taskIssue('No clear conclusion', 'Add a final paragraph starting "In conclusion,"', 'A conclusion is needed for a complete response.');
        if (!hasPosition && /agree|opinion|your own|outweigh|positive or negative|do you think|should/.test(P)) taskIssue('Your position is not clear', 'State your view, e.g. "I strongly believe that…"', 'An unclear position limits Task Response to band 5–6.');
        if (paras.length < 4 && wc > 120) taskIssue('Only ' + paras.length + ' paragraph' + (paras.length === 1 ? '' : 's'), 'Use 4–5 paragraphs: intro, 2–3 body, conclusion', 'Clear paragraphing is required for Coherence & Cohesion band 6+.');
        if (!hasExample && wc > 120) taskIssue('No supporting examples', 'Add an example with "For example," or "such as"', 'Examples develop your ideas and raise Task Response.');
        if (relevance < 0.35 && promptWords.length > 2) taskIssue('Essay may be off-topic', 'Address the key words of the question: ' + promptWords.slice(0, 5).join(', '), 'Answer every part of the question directly.');
      } else {
        if (!hasOverview && wc > 60) taskIssue('No overview', 'Add a sentence starting "Overall, …" summarising the main trends', 'Without an overview, Task Achievement is usually capped at band 5–6.');
        if (opinionT1) taskIssue('Personal opinion in Task 1', 'Remove opinions — describe only the data', 'Task 1 is an objective report.');
        if (!opts.process && numbers < 3 && wc > 60) taskIssue('Too few figures', 'Support your description with specific data (numbers, percentages)', 'Key features must be supported with data.');
        if (opts.process && !/\b(first|firstly|next|then|after|subsequently|finally|following)\b/i.test(text) && wc > 60) taskIssue('No sequencing words', 'Use first, next, then, after that, finally', 'Sequencers make a process description coherent.');
        if (kw.length && kwCov < 0.5 && wc > 60) taskIssue('Key categories not mentioned', 'Mention: ' + kw.slice(0, 5).join(', '), 'Cover all the main categories in the visual.');
        if (paras.length < 3 && wc > 100) taskIssue('Few paragraphs', 'Use intro, overview and 1–2 detail paragraphs', '');
      }
    }

    // ---------------- scoring ----------------
    const cl = (x) => U.clamp(x, 1, 9);
    let TR = 5.5, CC = 5.5, LR = 5.5, GRA = 5.5;
    if (task === 2) {
      TR += wc >= min ? 1 : wc >= min * 0.8 ? -1 : wc >= min * 0.5 ? -2 : -3;
      if (wc >= min + 20) TR += 0.5;
      if (hasPosition) TR += 0.75;
      if (hasConclusion) TR += 0.5;
      if (hasExample) TR += 0.5;
      TR += relevance >= 0.6 ? 0.5 : relevance < 0.3 ? -1 : 0;
      const body = paras.slice(1, -1);
      if (body.length >= 2 && U.avg(body.map((p) => U.wordCount(p))) >= 55) TR += 0.5;
    } else {
      TR += wc >= min ? 1 : wc >= min * 0.8 ? -1 : wc >= min * 0.5 ? -2 : -3;
      TR += hasOverview ? 1 : -1;
      if (opts.process) TR += /\b(first|next|then|after|subsequently|finally)\b/i.test(text) ? 0.5 : -0.5;
      else TR += numbers >= 5 ? 0.5 : numbers < 3 ? -1 : 0;
      TR += opinionT1 ? -1 : 0.25;
      if (kw.length) TR += kwCov >= 0.5 ? 0.5 : -0.5;
      if (passive && opts.process) TR += 0.25;
    }
    if (copied >= 3) TR -= 1;
    if (!speech) TR = Math.min(TR, wc >= min ? 9 : wc >= min * 0.95 ? 7 : wc >= min * 0.8 ? 6 : 5);
    CC += paras.length >= 4 ? 1 : paras.length === 3 ? 0.5 : paras.length === 1 && wc > 120 ? -1.5 : 0;
    if (task === 1 && paras.length >= 3) CC += 0.5;
    const advLinks = [...linkFound].filter((l) => ADV_LINKERS.has(l)).length;
    CC += advLinks >= 6 ? 1.25 : advLinks >= 4 ? 0.75 : advLinks >= 2 ? 0.25 : linkFound.size < 2 ? -1 : -0.5;
    const refs = (lower.match(/\b(this|these|those|such|which|the former|the latter|its|their)\b/g) || []).length;
    if (refs >= 5) CC += 0.5;
    CC += sents.length && initialLinks / sents.length <= 0.6 ? 0.5 : -0.5;
    CC += avgS >= 13 && avgS <= 28 ? 0.5 : avgS > 35 ? -0.5 : avgS < 9 ? -0.75 : 0;
    LR += lexDiv >= 0.8 ? 1 : lexDiv >= 0.76 ? 0.6 : lexDiv >= 0.72 ? 0.2 : lexDiv < 0.66 ? -1 : 0;
    const soph = contentTokens.filter((t) => (ACADEMIC.has(t) && RANK && (RANK.get(t) ?? 9) >= 1) || t.length >= 11);
    const sophRatio = contentTokens.length ? soph.length / contentTokens.length : 0;
    const sophDistinct = new Set(soph).size;
    LR += sophRatio >= 0.14 ? 1 : sophRatio >= 0.09 ? 0.5 : sophRatio < 0.04 ? -0.5 : 0;
    LR += sophDistinct >= 14 ? 0.75 : sophDistinct >= 7 ? 0.4 : 0;
    void academic; void advanced;
    const sp100 = per100(spellErr);
    LR += sp100 === 0 ? 0.5 : sp100 > 4 ? -2.5 : sp100 > 2.5 ? -1.5 : sp100 > 1 ? -0.75 : 0;
    LR -= Math.min(1.5, informalCount * 0.3);
    LR -= Math.min(1, repeatIssues * 0.25);
    const g100 = per100(grammarErr);
    GRA += g100 === 0 ? 1.5 : g100 <= 0.5 ? 1 : g100 <= 1 ? 0.5 : g100 <= 2 ? -0.5 : g100 <= 3.5 ? -1.5 : -2.5;
    const cx = sents.length ? complexS / sents.length : 0;
    GRA += cx >= 0.55 ? 1 : cx >= 0.35 ? 0.5 : cx < 0.15 ? -0.75 : 0;
    GRA += (passive ? 0.25 : 0) + (conditional ? 0.25 : 0) + (relative ? 0.25 : 0);
    GRA -= Math.min(1, punctErr * 0.25);
    if (sd >= 6) GRA += 0.25;
    const caps = wc < 50 ? 3 : wc < 100 ? 4.5 : wc < min * 0.6 ? 5.5 : 9;
    const crit = { TR: cl(Math.min(TR, caps)), CC: cl(Math.min(CC, caps)), LR: cl(Math.min(LR, caps)), GRA: cl(Math.min(GRA, caps)) };
    for (const k in crit) crit[k] = Math.round(crit[k] * 2) / 2;
    const band = wc === 0 ? 0 : Math.round(U.avg([crit.TR, crit.CC, crit.LR, crit.GRA]) * 2) / 2;

    // ---------------- tips ----------------
    const tips = [];
    const tip = (impact, t) => tips.push({ impact, t });
    issues.filter((i) => i.type === 'task').forEach((i) => tip(3, i.msg + ' → ' + i.fix + (i.tip ? '. ' + i.tip : '')));
    if (grammarErr) {
      const byMsg = {};
      issues.filter((i) => i.type === 'grammar').forEach((i) => (byMsg[i.msg] = byMsg[i.msg] || []).push(i));
      const top = Object.entries(byMsg).sort((a, b) => b[1].length - a[1].length)[0];
      tip(2.5, 'Grammar: ' + grammarErr + ' error' + (grammarErr > 1 ? 's' : '') + ' found. Most common: "' + top[0] + '" — e.g. "' + top[1][0].text + '" → "' + top[1][0].fix + '". ' + (top[1][0].tip || ''));
    }
    if (spellErr) tip(2.2, 'Spelling: ' + spellErr + ' misspelt word' + (spellErr > 1 ? 's' : '') + '. Add them to your personal spelling list and review it daily.');
    if (linkFound.size < 5 && wc > 80) tip(2, 'Cohesion: you used only ' + linkFound.size + ' different linking expressions. Add variety: however, consequently, in contrast, for instance, furthermore.');
    if (lexDiv < 0.7 && wc > 80) tip(1.8, 'Vocabulary range: your lexical diversity is ' + Math.round(lexDiv * 100) + '%. Replace repeated words with synonyms and topic-specific vocabulary.');
    if (cx < 0.35 && wc > 80) tip(1.7, 'Grammar range: only ' + Math.round(cx * 100) + '% of your sentences are complex. Use relative clauses (which/who), concessions (although/whereas) and conditionals (if…).');
    if (informalCount) tip(1.5, 'Register: ' + informalCount + ' informal word' + (informalCount > 1 ? 's' : '') + ' detected. Use academic alternatives.');
    if (avgS > 30) tip(1.2, 'Your sentences average ' + Math.round(avgS) + ' words. Shorter, clearer sentences reduce errors.');
    if (!passive && task === 1 && opts.process) tip(1.4, 'Use the passive voice to describe each stage ("The beans are roasted…").');
    if (!tips.length && wc >= min) tip(1, 'Excellent work! To push higher, add less common collocations and vary sentence openings.');
    tips.sort((a, b) => b.impact - a.impact);

    issues.sort((a, b) => a.start - b.start);
    return {
      wc, paragraphs: paras.length, sentences: sents.length, avgSentence: Math.round(avgS * 10) / 10, lexDiv: Math.round(lexDiv * 100) / 100,
      linkers: [...linkFound], linkCats, complexRatio: Math.round(cx * 100) / 100, spellErr, grammarErr, informalCount,
      issues, criteria: crit, band, tips: tips.map((t) => t.t), dictUsed: !!DICT, min,
      checks: { hasConclusion, hasPosition, hasExample, hasOverview, numbers, relevance: Math.round(relevance * 100) / 100, passive, conditional, relative },
    };
  };

  // render text with issue highlights (HTML)
  WA.highlight = (text, issues) => {
    let out = '', pos = 0;
    for (const i of issues) {
      if (i.start < 0 || i.start < pos) continue;
      out += U.esc(text.slice(pos, i.start));
      out += '<span class="issue ' + i.type + '" title="' + U.esc(i.msg + (i.fix ? ' → ' + i.fix : '')) + '">' + U.esc(text.slice(i.start, i.end)) + '</span>';
      pos = i.end;
    }
    return out + U.esc(text.slice(pos));
  };
  WA.CRIT_NAMES = { TR: 'Task Response', CC: 'Coherence & Cohesion', LR: 'Lexical Resource', GRA: 'Grammatical Range & Accuracy' };
  WA.TYPE_LABEL = { grammar: 'Grammar', spelling: 'Spelling', vocab: 'Vocabulary', style: 'Style', punct: 'Punctuation', task: 'Task' };
})();
