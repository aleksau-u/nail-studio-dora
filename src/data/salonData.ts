import type { ServiceItem, StudioInfoItem } from '../types/salon';

export const SALON_CONFIG = {
  studioName: 'Nail Studio Dora',
  ownerName: 'Teodora',
  motto: 'Ljepota u detaljima',
  address: 'Dobrovoljačka 6, Trebinje',
  fullAddress: 'Dobrovoljačka 6, 89101 Trebinje, Bosna i Hercegovina',
  city: 'Trebinje',
  instagramUsername: '_nailstudio.dora',
  instagramHandle: '@_nailstudio.dora',
  instagramProfileUrl: 'https://www.instagram.com/_nailstudio.dora/',
  instagramDmUrl: 'https://ig.me/m/_nailstudio.dora',
  whatsappNumber: '38766257621',
  whatsappBaseUrl: 'https://wa.me/38766257621',
  phoneDisplay: '+387 66 257 621',
  phoneHref: 'tel:+38766257621',
  email: 'nailstudiodora.tb@gmail.com',
  webhookUrl:
    'https://script.google.com/macros/s/AKfycbyI6Tn3z7lBW0ZlqVPBJRHOp_Mup3nRROd3f7FaCI4Mmk227C1k9mkHA2sNzMa1_nlM/exec',
  adminPin: '1234',
  googleMapsEmbedUrl:
    'https://maps.google.com/maps?q=Dobrovolja%C4%8Dka%206%2C%20Trebinje&t=&z=16&ie=UTF8&iwloc=&output=embed',
  googleMapsDirectUrl:
    'https://www.google.com/maps/search/?api=1&query=Dobrovolja%C4%8Dka+6%2C+Trebinje',
  workingHours: [
    { days: 'Ponedjeljak – Petak', hours: '09:00 – 20:00' },
    { days: 'Subota', hours: '09:00 – 16:00' },
    { days: 'Nedjelja', hours: 'Neradni dan' },
  ],
} as const;

export const TIME_SLOTS = [
  '09:00',
  '10:30',
  '12:00',
  '14:00',
  '15:30',
  '17:00',
  '18:30',
] as const;

export const SERVICES: ServiceItem[] = [
  {
    id: 'trajni-lak',
    name: 'Trajni lak',
    description:
      'Pedantan kombinovani manikir, ujednačavanje prirodnog nokta bazom i uredno nanošenje boje tik uz zanokticu za postojan sjaj.',
    durationMinutes: 60,
    priceKm: 35,
    tag: 'Najčešći izbor',
  },
  {
    id: 'gel-prirodni',
    name: 'Gel na prirodne nokte',
    description:
      'Tanko i čvrsto ojačavanje gelom preko prirodne dužine koje čuva nokte od lomljenja i pruža uredan, dugotrajan oblik.',
    durationMinutes: 75,
    priceKm: 40,
  },
  {
    id: 'korekcije',
    name: 'Korekcije',
    description:
      'Temeljna obrada zanoktica, obnavljanje oblika i postojanosti gela, uz osvježenje novom nijansom po vašem izboru.',
    durationMinutes: 75,
    priceKm: 40,
    tag: 'Održavanje',
  },
  {
    id: 'nadogradnja-dual-forme',
    name: 'Nadogradnja dual formama',
    description:
      'Savremena tehnika produžavanja noktiju za glatku površinu, prirodan luk i ujednačenu simetriju svakog nokta.',
    durationMinutes: 90,
    priceKm: 45,
  },
  {
    id: 'nadogradnja-sabloni',
    name: 'Nadogradnja šablonima',
    description:
      'Precizno produžavanje na šablonima u željenoj dužini i obliku, potpuno prilagođeno prirodnoj liniji vaše ruke.',
    durationMinutes: 105,
    priceKm: 50,
    tag: 'Preporuka studija',
  },
];

export const STUDIO_INFO_CARDS: StudioInfoItem[] = [
  {
    id: 'zakazivanje',
    number: '01',
    icon: 'calendar',
    title: 'Rad po zakazivanju',
    subtitle: 'Vrijeme posvećeno samo vama',
    description:
      'Svaki termin je u potpunosti posvećen jednom klijentu u prijatnom i mirnom ambijentu, bez žurbe.',
  },
  {
    id: 'dizajn',
    number: '02',
    icon: 'sparkles',
    title: 'Dogovor oko dizajna',
    subtitle: 'Vaša inspiracija unaprijed',
    description:
      'Mogućnost slanja fotografije željenog izgleda noktiju unaprijed prilikom zakazivanja kako bismo zajedno odabrali idealan stil.',
  },
  {
    id: 'promjena',
    number: '03',
    icon: 'clock',
    title: 'Promjena termina',
    subtitle: 'Ljubazna najava na vrijeme',
    description:
      'Molimo vas da eventualno odlaganje ili promjenu termina javite na vrijeme radi lakšeg usklađivanja rasporeda.',
  },
];
