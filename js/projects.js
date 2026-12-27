/* Project cards. Edit the text here; js/cards.js turns each entry into a card.
   title, what, result   plain text
   links                 the first one becomes the filled button
   images                file: used on tall screens; short: used when the window is short
                         phone, phoneShort: the same idea on phones. Leave both out to hide that image on phones.
                         size: [width, height] of "file". alt: describes the picture for screen readers. */
const PROJECTS = [
  {
    title: 'Paso a Paso',
    what: 'A free scholarship finder for El Paso students, in English and Spanish.',
    result: 'I introduced it at a workshop for 30 students, and 15 told me it was useful. Some have since found scholarships through it.',
    links: [
      {label: 'Visit pasoapaso.app', url: 'https://pasoapaso.app'},
      {label: 'See the code', url: 'https://github.com/ian-vazquez/Paso-a-Paso'},
    ],
    images: [
      {file: 'images/paso-en-tall.webp', short: 'images/paso-en-short.webp', phone: 'images/paso-en-phone.webp', phoneShort: 'images/paso-en-phone-short.webp',
       size: [1170, 2037], alt: 'Paso a Paso in English: a list of open scholarships, soonest deadline first'},
      {file: 'images/paso-es-tall.webp', short: 'images/paso-es-short.webp',
       size: [1170, 2037], alt: 'The same page in Spanish'},
    ],
  },
];
