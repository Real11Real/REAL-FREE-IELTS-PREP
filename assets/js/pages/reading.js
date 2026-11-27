/* REAL IELTS — Reading hub. */
(function () {
  'use strict';
  const RI = window.RI;
  RI.pages = RI.pages || {};
  RI.pages.reading = {
    title: 'Reading', shell: true, auth: true,
    render: () => {
      const list = RI.content.readingList();
      return '<div class="page">' + RI.hub.hero({ rgb: '255,154,60', big: list.length, eyebrow: 'Reading room · Coach Noor', title: 'Read faster.<br>Score higher.', sub: 'Academic passages with matching headings, True/False/Not Given, sentence completion and multiple choice. After you submit, the evidence for every answer is highlighted in the passage so you learn exactly where to look.', extra: RI.hub.progressChips(list) }) +
        RI.hub.grid('reading', list, null) + '</div>';
    },
    mount: (el) => RI.hub.mount(el, 'reading', RI.content.readingList()),
  };
})();
