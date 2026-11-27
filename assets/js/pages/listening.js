/* REAL IELTS — Listening hub. */
(function () {
  'use strict';
  const RI = window.RI;
  RI.pages = RI.pages || {};
  RI.pages.listening = {
    title: 'Listening', shell: true, auth: true,
    render: () => {
      const list = RI.content.listeningList();
      const voice = RI.tts.available() ? '' : '<div class="feedback no mt" style="font-size:14px">⚠️ This browser has no speech audio. Listening exercises will fall back to transcripts — use Chrome, Edge or Safari for audio.</div>';
      return '<div class="page">' + RI.hub.hero({ rgb: '34,225,255', big: list.length, eyebrow: 'Listening lab · Coach Leo', title: 'Train your ear<br>for every part', sub: 'Form completion with spelled names and numbers, information talks, academic discussions and lectures — all with built-in IELTS traps. Every answer is checked automatically and mistakes are classified (spelling, plural, word limit, number) with a tip to fix them.', extra: RI.hub.progressChips(list) + voice }) +
        RI.hub.grid('listening', list, [['', 'All'], ['p1', 'Part 1'], ['p2', 'Part 2'], ['p3', 'Part 3'], ['p4', 'Part 4'], ['dict', 'Dictation']]) + '</div>';
    },
    mount: (el) => RI.hub.mount(el, 'listening', RI.content.listeningList()),
  };
})();
