/* Project cards, in order. Edit the text here; js/cards.js turns each entry into a card.
   title, what           plain text
   result                the large text
   part                  optional: smaller text under the result
   links                 optional: the first one becomes the filled button
   caption               optional: small text under the image
   shape                 optional: 'tall' for one upright photo
   images                file: used on tall screens; short: used when the window is short
                         phone, phoneShort: the same idea on phones
                         hidePhone: true leaves that image out on phones
                         phoneHeight: optional limit on phones, as a percent of the screen height
                         size: [width, height] of "file". alt: describes the picture for screen readers. */
const PROJECTS = [
  {
    title: 'Paso a Paso',
    what: 'A free scholarship finder for El Paso students, in English and Spanish.',
    result: 'Launched at a workshop I led for 30 students. Students have since found scholarships through it.',
    links: [
      {label: 'Visit pasoapaso.app', url: 'https://pasoapaso.app'},
      {label: 'See the code', url: 'https://github.com/ian-vazquez/Paso-a-Paso'},
    ],
    images: [
      {file: 'images/paso-en-tall.webp', short: 'images/paso-en-short.webp', phone: 'images/paso-en-phone.webp', phoneShort: 'images/paso-en-phone-short.webp',
       size: [960, 1854], alt: 'Paso a Paso in English, showing the El Paso Community Foundation Scholarships, due February 15, 2027'},
      {file: 'images/paso-es-tall.webp', short: 'images/paso-es-short.webp', hidePhone: true,
       size: [960, 1854], alt: 'The same scholarship in Spanish'},
    ],
  },
  {
    title: 'Border wait times',
    what: 'A pipeline that collects live wait times at four El Paso crossings, and a model that predicts them.',
    result: 'Average waits drop to about 18 minutes around 2 am and climb to about an hour around 4 pm.',
    links: [{label: 'See the code', url: 'https://github.com/ian-vazquez/border-wait-times'}],
    caption: 'The line is the average passenger wait at three bridges. About half of all waits fall inside the shaded band.',
    images: [
      {file: 'images/border-tall.webp', short: 'images/border-short.webp', phone: 'images/border-phone.webp',
       size: [2040, 1740], alt: 'Line chart of the average wait by hour, from 18 minutes at 2 am to 61 minutes at 4 pm, with a band showing the middle half of waits'},
    ],
  },
  {
    title: 'Spiking neural network',
    what: 'A MITES team project at MIT that recognizes hand gestures from event-camera data, modeled on how people see.',
    result: 'Won Best Project. Our spiking network reached 73% accuracy, compared with 92% for a standard network.',
    part: 'I prepared the data, interpreted the results and led the documentation.',
    caption: 'Each row is one gesture, tested 24 times. Brighter squares on the diagonal mean more correct answers.',
    images: [
      {file: 'images/snn.webp', phone: 'images/snn-phone.webp', phoneHeight: 38,
       size: [2872, 1688], alt: 'Two grids of predicted against actual gestures. The standard network got 242 of 264 correct and the spiking network got 193 of 264.'},
    ],
  },
  {
    title: 'Solar charging system',
    what: 'A portable solar charger that switches between panel and battery power. I wrote the control code and my partner built the hardware.',
    result: '1st place at the regional science fair and a special award at state. This year we’re testing cooling and collecting data to predict the best panel angle for each hour.',
    caption: 'This year’s build, in progress',
    shape: 'tall',
    images: [
      {file: 'images/solar.webp', phoneHeight: 45, size: [1522, 2036], alt: 'The back of a solar panel on a wooden frame, tilted by a metal actuator'},
    ],
  },
  {
    title: 'Respira EP',
    what: 'A web app that compares El Paso’s air quality with border traffic.',
    result: 'I led the Flutter frontend, translated it into Spanish and designed the logo. My partner built the backend.',
    links: [{label: 'Visit respira-ep.web.app', url: 'https://respira-ep.web.app'}],
    images: [
      {file: 'images/respira-en-tall.webp', short: 'images/respira-en-short.webp', phone: 'images/respira-phone.webp',
       size: [960, 1854], alt: 'Respira EP in English, showing a map of El Paso and Ciudad Juárez'},
      {file: 'images/respira-es-tall.webp', short: 'images/respira-es-short.webp', hidePhone: true,
       size: [960, 1854], alt: 'The same map in Spanish'},
    ],
  },
];
