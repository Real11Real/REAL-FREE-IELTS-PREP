/* REAL IELTS — Speaking hub. */
(function () {
  'use strict';
  const RI = window.RI;
  RI.pages = RI.pages || {};
  RI.pages.speaking = {
    title: 'Speaking', shell: true, auth: true,
    render: () => {
      const list = RI.content.speakingList();
      const sr = window.SpeechRecognition || window.webkitSpeechRecognition;
      return '<div class="page">' + RI.hub.hero({ rgb: '139,92,246', big: list.length, eyebrow: 'Speaking studio · Coach Sam', title: 'Speak with<br>confidence', sub: 'The examiner reads each question aloud. Answer with your microphone (live transcription in Chrome and Edge) or type your answer. Coach Sam then analyses fluency, vocabulary, grammar and pace, and gives you a band estimate with tips.', extra: RI.hub.progressChips(list) + '<div class="row mt"><span class="badge ' + (sr ? 'good' : 'warn') + '">' + (sr ? '🎙 Voice recognition available in this browser' : '⌨️ Voice recognition unavailable — typed answers supported') + '</span></div>' }) +
        RI.hub.grid('speaking', list, [['', 'All'], ['p1', 'Part 1'], ['p2', 'Part 2 & 3']]) + '</div>';
    },
    mount: (el) => RI.hub.mount(el, 'speaking', RI.content.speakingList()),
  };
})();
