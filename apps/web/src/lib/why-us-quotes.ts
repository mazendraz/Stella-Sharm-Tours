/**
 * Guest quotes for the home "Why Stella" section, copied verbatim from
 * data/google-reviews.json (captured from the public Google listing on
 * 2026-11-26). Never edit, shorten or translate the text: why-us-quotes.test.ts
 * checks every quote against the source file byte for byte.
 *
 * Visitors see up to twelve 5-star quotes (owner, 2026-11-29: show that there
 * are many). Each language lists its own reviews first; Spanish, German and
 * Turkish have fewer than twelve, so English reviews (marked lang: 'en') fill
 * the rest. Arabic has its own list; every other language shows English.
 * Left out on purpose: reviews that name another company, mention a
 * complaint, are in a different language than detected, or may come from
 * someone connected to the business.
 */
export type GuestQuote = {
  id: string;
  author: string;
  lang: string;
  text: string;
};

/** Overall Google rating at capture time (data/google-reviews.json meta). */
export const googleRatingAtCapture = {
  rating: 5.0,
  count: 499,
  capturedAt: '2026-11-26',
};

// Count supplied by the owner on 2026-12-17, independently of the archived quotes.
export const googleRating = {
  rating: googleRatingAtCapture.rating,
  count: 700,
};

export const googleListingUrl =
  'https://www.google.com/maps/place/Stella+sharm+tours+by+heroes+travel/@27.8669735,34.293776,17z/data=!4m8!3m7!1s0x14533b00629c9acd:0x45ce161e00e9f2bf!8m2!3d27.8669735!4d34.293776!9m1!1b1!16s%2Fg%2F11msgw0xlv';

export const guestQuotes: Record<string, GuestQuote[]> = {
  en: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25CR09XNW5jSGhSVUZsT1FqTjBlbEZtU0VwSE4zYxAB',
      author: 'Naira RaShaD',
      lang: 'en',
      text: '​Top-notch service and seamless planning for  getaway. A trustworthy company that truly cares about its clients—I will definitely book with them again.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Sek56SlphM2xvYkhZNGQyZExUekYzVmxOME4wRRAB',
      author: 'Shak Ali',
      lang: 'en',
      text: "Our guide was brilliant, very professional, Knowledgeable, felt very safe and welcoming.\nThe guide / tour wasn't rushed and paid attention to detail. I would highly recommend 10000%",
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21KeFQwWktNMVpXVWt0NE0wNVNTVGxVVjJwTFNHYxAB',
      author: 'Mhimdi Oumayma',
      lang: 'en',
      text: 'They provide an amazing experience! The staff is professional, friendly, punctual, and full of positive energy. The atmosphere is fantastic, and everyone is incredibly kind and welcoming. I highly recommend this agency❤❤',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25sMVVpMWZPV3hQUVVnNFprMXJTR3hSWm1SWlMxRRAB',
      author: 'Baiba Gulbe',
      lang: 'en',
      text: 'Very good tours. Harry as quide was excelent, helpfull and nice. Our private tour of 4 people was from Sharmelseih to Salama canyon with jeep safari, we visited Mushroom rock too. Dine in Dahaba, Ali Baba restourant. Really good food. Highly recomend tour services!!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT205d05pMHhVMlpQWWxJd2QycERjM1JJVWtod01rRRAB',
      author: 'George Wakil',
      lang: 'en',
      text: 'Great service! So much fun! The whole family had a great time! Shams was amazing',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25KMVUyRk1ZVkJtVm5jM056YzVaVGhVYkhOSlNVRRAB',
      author: 'Godute Lingyte',
      lang: 'en',
      text: 'It was really fun and it was well organised, food was delicious and the activities were thrilling. 🇱🇹',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Oc1ZHTjJNbEZ0YlVseGNIcFFUMVpCVFdkdWQxRRAB',
      author: 'Rogerta pintilei',
      lang: 'en',
      text: 'A great experience with our chef Mostafa, who guided us throughout—we had a lot of fun.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xCck1EQTFaMkZmWlRoVFUyRkVibmhQUkdodVRFRRAB',
      author: 'Morgan S',
      lang: 'en',
      text: 'We had a great day exploring visiting the pyramids and museum with our tour guide Fares. He was so helpful and his knowledge of all the history was amazing. He took his time to answer all our questions. Such a great day!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Sa1ZFRkRUVTFKUTBGdFgzbFdZMnh2U2xnNGQyYxAB',
      author: 'Carly',
      lang: 'en',
      text: 'We had a great day with Fares as our guide. The day ran smoothly from start to finish. He was extremely knowledgable and told us lots of interesting information on Egyptian history. He was friendly and very helpful. We loved visiting the grand egyptian museum and the pyramids.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21Gd1ZuUnNRMnRqT0ZWeVVXa3pjbWR1Tmt3MVQxRRAB',
      author: 'Dimitar Dimitrov',
      lang: 'en',
      text: 'Very good trip, worth every cent. The staff is very competent and polite.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2tkZlQyZHJZa2xpYmpaUVFYZGpTbFk0ZGxaNU5GRRAB',
      author: 'mavish iyshia',
      lang: 'en',
      text: 'Excellent service. Everything start from finish was exceptional. Thank you all for your service. Highly recommend.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25wUFpEbE9VRTlVYkVweGMzRldMVWhOYlhSR2VYYxAB',
      author: 'Александра Димитрова',
      lang: 'en',
      text: 'All the staff was very careful with us, so nice and attentive. If you are scared or can’t swim they are always by your side to help you',
    },
  ],
  it: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25jNU0wcDFNa2gzY25BeWVuVk5aVjlXV0dKR1IzYxAB',
      author: 'Alessia Scipione',
      lang: 'it',
      text: 'Guida fantastica tutto organizzato nei minimi dettagli , viaggio,soste,snorkeling,immersioni, tutto fantastico ❤️ anche con i bambini tutti bravissimi😍\n\nConsigliatissimo !!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pKNVlqSnJPQzFuYlU0eGJVaFNSbTl6WDFGelNVRRAB',
      author: 'Krystel Ped',
      lang: 'it',
      text: "Esperienza bellissima tutto favoloso grazie ai ragazzi sono riuscita a vedere anch'io la barriera!",
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xJeU1VbDZXa2gyVFhKclFWQjJMV2h2T0dwRlZXYxAB',
      author: 'Esse BI BI',
      lang: 'it',
      text: 'Wow stupendo tutto, barca mare cibo tutto divertente, poi Ismail che bravo e gentile ci rivedremo il prossimo anno ❤️',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Gc1IySkJVVXd0VUVsRmNFaDRXRWt4Vlcxa1dsRRAB',
      author: 'Merieme Mahsoune',
      lang: 'it',
      text: 'Esperienza molto bella complimenti ai ragazzi molto bravi sopratutto karim ismail e gli altri',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21vM2JtcGFNVkpJVW5aSU9HZ3pYMDEwUjNoUmJGRRAB',
      author: 'Jacopo Lollo',
      lang: 'it',
      text: 'Esperienza bellissima, staff cordiale e super efficiente, ci hanno coccolato tutto il giorno, buonissimo anche il pranzo. Persone magnifiche. Una menzione speciale a Jemel',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xOb1RXZHRVM2gyVmpWcGIwNXBXR2RWYUhjd2EzYxAB',
      author: 'Simona Carmenati',
      lang: 'it',
      text: 'Esperienza positiva. Ho fatto la mia prima immersione ed è stata bellissima. I ragazzi dello staff professionali e gentili.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pCbldFNVdSMWRIWjBwTFIyZHZMVFp3YW1KSlMxRRAB',
      author: 'Antonella Modica',
      lang: 'it',
      text: 'Bellissima esperienza! Tutto molto bello e organizzato. Un ringraziamento speciale a Jemel!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xWTVdEZFRhbDkxTm5SVlRVWnBia2xDUTBWeU1XYxAB',
      author: 'Anthony',
      lang: 'it',
      text: 'Bellissima esperienza servizio ottimo soprattutto per assistenza in mare per immersioni e tragitto per l’isola che non c’è',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xwU2FFRkJkWGQyUnpCcU1taFdPWFU1Um1KamNXYxAB',
      author: 'Nadia Ligas',
      lang: 'it',
      text: 'Esperienza fantastica e Walled e’ stato altrettanto, scrupoloso e ottima guida',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2psemN6a3RiRlZNYVVGNE0zaDZVVmhOTkc5ZlRWRRAB',
      author: 'Grace Suarez',
      lang: 'it',
      text: 'Abbiamo fatto due escursioni con loro, una gita in barca a Ras mohammed e l‘Isola Bianca e quella della motorara ed entrambe sono andate molto bene. Ci siamo trovati divinamente, non potevamo chiedere di meglio. Grazie ancora a Mohammed per averci fatto fare queste belle esperienze!! Consigliatissimo',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2t0S2VGSkhYMVpQYVVFd1VGRmtaMUowTmxaVk9HYxAB',
      author: 'Giovanni Zidda',
      lang: 'it',
      text: 'Spettacolare, esperienza bellissima, transfert arrivato in hotel. Poi qualche minuto ad aspettare appena arrivati poi armando si è preso cura di noi con giro stupendo prima nella valle dell’eco poi té e acqua beduina.\nBellissima esperienza consiglio molto\nGentilissimi e preparati nella storia dell’egitto!!\nGran fotografo la guida grazie',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xsVVNuUTRNMjVHZUhJNGJ6aExXRkUyVkVFd1NGRRAB',
      author: 'piero dalena',
      lang: 'it',
      text: 'Esperienza favolosa al giusto prezzo, devi scegliere le escursioni pagare e per il resto pensano tutto loro devi solo aspettare di vivere il tuo sogno',
    },
  ],
  es: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xSRlRVeFFORE5LYzFoWmJVUjZaMlpQZG1sUWJtYxAB',
      author: 'Ana María Urrego Florez',
      lang: 'es',
      text: 'Super Recomendados, el precio es economico y la calidad de los tour excelente, atentos y muy amables, tienen siempre todo listo y preparado, todos los tours son muy completos y organizados, Recomendado al 100%',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21NMVgzSTFXR3BhV2tWWk9WWkRTWEpPUVV0ck5sRRAB',
      author: 'Susana García',
      lang: 'es',
      text: 'Un gran trabajo del equipo entero. Muy atentos en todo tipo de detalles. Ayudan muchísimo en todos los sentidos.\nVolveríamos a repetir!!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2w5c04xSnpjVTlNVTI5MlgxZzNaRmRKWkMxUFoxRRAB',
      author: 'Silvia Chaves',
      lang: 'es',
      text: 'Experiencia increíble muy recomendable. Yo hice quads y los guías muy agradables y atentos',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2psM1FVTlZaVWc0WnpoQ1ZVRjFXbVY0Um5RNWRVRRAB',
      author: 'Nuria Galacho',
      lang: 'es',
      text: 'Organizan las excursiones muy bien y muy baratas. Están localizables siempre a cualquier hora, responden en segundos. Vehículos nuevos. Guías, conductores y fotógrafos muy simpáticos . No hablan español pero se esfuerzan para que lo entiendas todo. Agencia muy recomendable',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2toUWRHTTBNVjkwTUdKUFNWOW9ZbmxQVTFKYU9GRRAB',
      author: 'Mireia Vives Pérez',
      lang: 'es',
      text: 'La excursión ha sido fantástica. La tripulación súper amables, simpáticos y te ayudan en todo. La comida buffet muy buena. Hemos hecho Diving y la experiencia ha sido increíble. Recomendamos 100%\n\nMuchas gracias',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2kxVE5GVnhPRWRpYnpJNU5sZE1kRVI1Vkc1TmRYYxAB',
      author: 'David S',
      lang: 'es',
      text: 'Experiencia muy chula y completa , tanto los quads como los camellos , los hombres muy majos !',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pVM1JYSkVlbVJzTUZvMFdVSmFORXRhU2xRNFZrRRAB',
      author: 'WithLove WithLove',
      lang: 'es',
      text: 'Todo muy bien, todo muy lindo! Excelente servicio!  Los chicos de la embarcación son maravillosos. STELLA tour 10 de 10',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25CR09XNW5jSGhSVUZsT1FqTjBlbEZtU0VwSE4zYxAB',
      author: 'Naira RaShaD',
      lang: 'en',
      text: '​Top-notch service and seamless planning for  getaway. A trustworthy company that truly cares about its clients—I will definitely book with them again.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Sek56SlphM2xvYkhZNGQyZExUekYzVmxOME4wRRAB',
      author: 'Shak Ali',
      lang: 'en',
      text: "Our guide was brilliant, very professional, Knowledgeable, felt very safe and welcoming.\nThe guide / tour wasn't rushed and paid attention to detail. I would highly recommend 10000%",
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21KeFQwWktNMVpXVWt0NE0wNVNTVGxVVjJwTFNHYxAB',
      author: 'Mhimdi Oumayma',
      lang: 'en',
      text: 'They provide an amazing experience! The staff is professional, friendly, punctual, and full of positive energy. The atmosphere is fantastic, and everyone is incredibly kind and welcoming. I highly recommend this agency❤❤',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25sMVVpMWZPV3hQUVVnNFprMXJTR3hSWm1SWlMxRRAB',
      author: 'Baiba Gulbe',
      lang: 'en',
      text: 'Very good tours. Harry as quide was excelent, helpfull and nice. Our private tour of 4 people was from Sharmelseih to Salama canyon with jeep safari, we visited Mushroom rock too. Dine in Dahaba, Ali Baba restourant. Really good food. Highly recomend tour services!!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT205d05pMHhVMlpQWWxJd2QycERjM1JJVWtod01rRRAB',
      author: 'George Wakil',
      lang: 'en',
      text: 'Great service! So much fun! The whole family had a great time! Shams was amazing',
    },
  ],
  fr: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25oSlkyNHphakEwVkRaalJGbDNVbmRQZEd3NU0wRRAB',
      author: 'ribolini jonathan',
      lang: 'fr',
      text: 'Merci à Erman pour l’organisation de nos excursions en famille!!!\nEn particulier la journée en bateau privé.\nÀ très vite',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xGNGJGUmxNV1ZHT1ZNNWJ6SkNVbTkyVEVsRE5XYxAB',
      author: 'selma',
      lang: 'fr',
      text: 'Excellent experience  l’équipe est super\nÀ refaire  et très professionnel',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21WeE5Vd3pVV0U0V0VGNGRtMDRkekpITkdwR01WRRAB',
      author: 'Yassine Lakhlifi',
      lang: 'fr',
      text: 'Nous avons passé une agréable journée, staff très professionnel et a l’écoute, la plongée était une tuerie faites en couple je le conseille vivement.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2sxRVpXNWpURk14WVRGcmVYTkNibmhqYTIxRVoyYxAB',
      author: 'vanessa B',
      lang: 'fr',
      text: 'Nous avons fait 3 excursions avec Stella sharm tours, Ras Mohamed et white Island, Dahab et le safari avec dîner bédouin et spectacle.\nTout était très bien organisé, les guides étaient sympathiques, les activités nous ont bcp plu.\nAhmed a suivi le déroulé chaque jour et nous a bien accompagné.\nJe recommande Stella sharm tours !',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2t0TFREbGZlVWd4VW0xcGIwSldTM05JVDFOSFRVRRAB',
      author: 'UMUT P',
      lang: 'fr',
      text: 'Très bon prestataire, sécurisé et mise à disposition de matériel pour du snorkeling, adapté aux familles et aux enfants. Nourriture incluse, bateau propre.\nSpécial mention pour Mostafa.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21wR2FWOVNZWFY1VGxJMGNrMUJUa1ZzTTE5SFVtYxAB',
      author: 'Valérie LEBLANC',
      lang: 'fr',
      text: 'Nous avons fait 6 excursions avec cette compagnie\nProfessionnaliste toujours dispo à votre écoute pour toutes demandes ou modifications\nJe recommande',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2tGeVExQndNMUZWTW5GNk1VUllNVFpuWWs5SlQyYxAB',
      author: 'mohammed nassim boucheta',
      lang: 'fr',
      text: 'La balade était vraiment très agréable, génial et ambiante , même le personnel très accueillant',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xWb1EzTklhM1Z1V2t0WFkxaFpNMmwwTVhSVGQyYxAB',
      author: 'Djounayde Said',
      lang: 'fr',
      text: 'Expérience très intéressante,  musique au rendez vous et on a bien manger , très bien , rien a signaler.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pReE5FaHBUMmRyZW1GZmVYSkdWREoyVkZOYU1GRRAB',
      author: 'Badr Fares',
      lang: 'fr',
      text: 'Tres bonne ambiance\nJe recommande vivement d’accompagner Mr Chams qui à été tres sympa gentil et serviable.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xwa09XWkJiWGh0UkRoYVNsVjRNRGxWVlY5MlRWRRAB',
      author: 'H. G',
      lang: 'fr',
      text: "Safary avec mes enfants tout c'est bien passé. Organisation depuis l'hôtel et jusqu'à la dépose à l'hôtel.",
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pKcVlYWm1Na2t5U2xBeFpHUXRPSEZIUVdkYWFFRRAB',
      author: 'Wiam',
      lang: 'fr',
      text: 'Super accueil par le monsieur de l’agence très pro reste en contact pour savoir est ce que tout est bien passé',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2tveVFsUk1kRXhzUVRoMWVtOHdUMWR4VVdkSlUwRRAB',
      author: 'lise boidin',
      lang: 'fr',
      text: 'Une bonne journée, le personnel agréable, les spots de plongée sont magnifiques, nous avons même eu la chance de voir des dauphins et nemo !',
    },
  ],
  de: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25CV1RWVmZWMWRrUlhvMlQwOUZXSFJtUXpob2FtYxAB',
      author: 'Omar Alsoly',
      lang: 'de',
      text: 'Ich war mit meiner Familie hier unterwegs. Alles war super organisiert, der Service war richtig toll. Das Boot war sauber und der Guide war echt klassei ch habe ein großartiges Taucherlebnis in Ras Mohammed gehabt. Wir werden ganz sicher bald wiederkommen. Vielen Dank von Herzen!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25CR09XNW5jSGhSVUZsT1FqTjBlbEZtU0VwSE4zYxAB',
      author: 'Naira RaShaD',
      lang: 'en',
      text: '​Top-notch service and seamless planning for  getaway. A trustworthy company that truly cares about its clients—I will definitely book with them again.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Sek56SlphM2xvYkhZNGQyZExUekYzVmxOME4wRRAB',
      author: 'Shak Ali',
      lang: 'en',
      text: "Our guide was brilliant, very professional, Knowledgeable, felt very safe and welcoming.\nThe guide / tour wasn't rushed and paid attention to detail. I would highly recommend 10000%",
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21KeFQwWktNMVpXVWt0NE0wNVNTVGxVVjJwTFNHYxAB',
      author: 'Mhimdi Oumayma',
      lang: 'en',
      text: 'They provide an amazing experience! The staff is professional, friendly, punctual, and full of positive energy. The atmosphere is fantastic, and everyone is incredibly kind and welcoming. I highly recommend this agency❤❤',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25sMVVpMWZPV3hQUVVnNFprMXJTR3hSWm1SWlMxRRAB',
      author: 'Baiba Gulbe',
      lang: 'en',
      text: 'Very good tours. Harry as quide was excelent, helpfull and nice. Our private tour of 4 people was from Sharmelseih to Salama canyon with jeep safari, we visited Mushroom rock too. Dine in Dahaba, Ali Baba restourant. Really good food. Highly recomend tour services!!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT205d05pMHhVMlpQWWxJd2QycERjM1JJVWtod01rRRAB',
      author: 'George Wakil',
      lang: 'en',
      text: 'Great service! So much fun! The whole family had a great time! Shams was amazing',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25KMVUyRk1ZVkJtVm5jM056YzVaVGhVYkhOSlNVRRAB',
      author: 'Godute Lingyte',
      lang: 'en',
      text: 'It was really fun and it was well organised, food was delicious and the activities were thrilling. 🇱🇹',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Oc1ZHTjJNbEZ0YlVseGNIcFFUMVpCVFdkdWQxRRAB',
      author: 'Rogerta pintilei',
      lang: 'en',
      text: 'A great experience with our chef Mostafa, who guided us throughout—we had a lot of fun.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xCck1EQTFaMkZmWlRoVFUyRkVibmhQUkdodVRFRRAB',
      author: 'Morgan S',
      lang: 'en',
      text: 'We had a great day exploring visiting the pyramids and museum with our tour guide Fares. He was so helpful and his knowledge of all the history was amazing. He took his time to answer all our questions. Such a great day!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Sa1ZFRkRUVTFKUTBGdFgzbFdZMnh2U2xnNGQyYxAB',
      author: 'Carly',
      lang: 'en',
      text: 'We had a great day with Fares as our guide. The day ran smoothly from start to finish. He was extremely knowledgable and told us lots of interesting information on Egyptian history. He was friendly and very helpful. We loved visiting the grand egyptian museum and the pyramids.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21Gd1ZuUnNRMnRqT0ZWeVVXa3pjbWR1Tmt3MVQxRRAB',
      author: 'Dimitar Dimitrov',
      lang: 'en',
      text: 'Very good trip, worth every cent. The staff is very competent and polite.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2tkZlQyZHJZa2xpYmpaUVFYZGpTbFk0ZGxaNU5GRRAB',
      author: 'mavish iyshia',
      lang: 'en',
      text: 'Excellent service. Everything start from finish was exceptional. Thank you all for your service. Highly recommend.',
    },
  ],
  ru: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pabVRXNVliMnhoZWtVMmNrbDBRV3B6UW1wSlptYxAB',
      author: 'Ekatetina Golyadkina',
      lang: 'ru',
      text: 'Отличная компания.  Все прошло по договорённости. Прогулка на катере была супер. Капитан понял какой у нас интерес и делал акцент на нём.\nСпасибо',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xSbGJWcFJURWh6YzFrd2RXUm9abVUwWlVJMlNWRRAB',
      author: 'Сергей Змитрукевич',
      lang: 'ru',
      text: 'Брали 4 экскурсии, сафари, дайвинг, гору Моисея и купание в дельфинами.\nВсе было организовано отлично, без нареканий, цены адекватные, куча новых эмоций)',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25ZMmFVZE9aVTFDVVhwTVJuSlJibXhRWW1sbWVYYxAB',
      author: 'Maksim Shubenok',
      lang: 'ru',
      text: 'Спасибо большое за такую яркую, впечатляющую экскурсию!  Эти виды навсегда останутся в нашей памяти!❤️\nДайвинг- отдельный вид искусства!🫶',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21wa2QyVmtSRFphVnpaRE1sazVWazFHVlVwSmQwRRAB',
      author: 'Иоланта Микалаускайте',
      lang: 'ru',
      text: 'Отличнот провели время. Профессиональные инструкторы помогли погрузиться с дайвингом)',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25RellqaExVak5uVVUxU1lYWlRablJMT0ZwTFltYxAB',
      author: 'Анна',
      lang: 'ru',
      text: 'Очень хочется поблагодарить Mohameda за все экскурсии, которые он нам советовал, рассказывал, очень дображелателен и не навязчив. Обращаемся не в первый раз за экскурсиями, всегда на связи был с нами, всё четко без изменений по времени. Обязательно будем в Шарме отдыхать только к вам обращаться и советовать вас.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21wa1p6UlpNMnhHV1ZReFMySXRhVmRqYzBSb1ZYYxAB',
      author: 'Olga Kiseleva',
      lang: 'ru',
      text: 'Мухамед -самый лучший дельфин! Поездка очень понравилась, вся команда профессионалов. Очень комфортно и весело! Очень рекомендую данную команду. Абугабел -самый лучший инструктор по дайвингу!!! Удачи вам, ребята!!!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2psdlpqSkNhRFUyVGxGNVZrZGFXVU5NTTBwQ2MxRRAB',
      author: 'Пётр Минаев',
      lang: 'ru',
      text: 'Хорошие иструктора дайвинга, первый раз погружался - всё отлично, рекомендую!',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pSRWNsZHNjR2RyV0doelpIQXdObFZuTTIwMVJYYxAB',
      author: 'Денис Баталёнок',
      lang: 'ru',
      text: 'Спасибо большое за доставленное мероприятия ,советую посетить данное место и остаца в удовольствии',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25OeWFrYzJZelp6UkRoblkyOHhMVE5pYTB0SU9HYxAB',
      author: 'Елизавета Безымянская',
      lang: 'ru',
      text: 'Отдохнули замечательно, море впечатлений, дайвинг на высоте, снорклинг в нескольких локациях, персонал ответственный, за всем следит, всех контролирует, все безопасно. Подводный мир прекрасен. Поездка на Белый остров оставила море впечатлений!!! Понравилось все!!! Всем большое спасибо за организацию, особенно Маше!!)',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2taSmIyOTRhakJQUm5CS1NEWkxkV2hVWTIxNlNIYxAB',
      author: 'Любовь Гордиенко',
      lang: 'ru',
      text: 'Впечатления от тура превосходные. Водитель доставил нас быстро и с комфортом. Гид очень доброжелательный , весёлый ( с ним скучно не было) и рассказывал все интересно, по сути . Рекомендую',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xVNVFtbHJha2hZT0hKVFZFOHRiM3BqUzBrelRXYxAB',
      author: 'Алина Соколова',
      lang: 'ru',
      text: 'В свой день рождение я получила много приятных эмоций от экскурсии. Дружелюбная команда. Наш инструктор Башар самый лучший!)',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2toVFZIcFRhR1J6Tm05b2FXazFaRGhuV0Zvd1VIYxAB',
      author: 'Юлий',
      lang: 'ru',
      text: 'Все прошло хорошо,хорошо покормили хорошая яхта, был дайвинг прошел хорошо, сгорклинг тоже, спасибо',
    },
  ],
  tr: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25oWE5FRldaRVZDVUdOalYwSk1NWEZvU201dVVWRRAB',
      author: 'Fatih Keşvelioğlu',
      lang: 'tr',
      text: 'Mısıra ilk gelişimiz atv safari turu deve binişi bedevi gecesi her şey harikaydı muhteşem bir deneyim oldu bizim için çalışanlar çom güler yüzlüydü herkese teşekkür ederiz',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21WblVsSXlNVUYwWjFrMlFUWmZTM0ZDT0VscExYYxAB',
      author: 'Tolga',
      lang: 'tr',
      text: 'Jamal çok yardımseverdi başından sonuna çok güzel bir turdu. Mercan resimleri ve balıklar görülmeye değerdi. Ekstra dalış yapmayı öneririm.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25WME1qSTJWSGh2YkROWmFYWlNRekZTTkRSZlpHYxAB',
      author: 'Faruk Sevgin',
      lang: 'tr',
      text: 'Safari turu ve deve turu çok eğlenceliydi. Bedevi gösterisiyle birlikte toplam 5 saat güzel bir turdu. Rehber Walid bizimle çok ilgilendi herhangi bir sorun yaşamadık. Walide burdan sevgiler, teşekkürler.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21OV1IzZ3pZVVpPVVhobWJqUjNNMnBOU1ZBNE1XYxAB',
      author: 'Mma Mma',
      lang: 'tr',
      text: "Ras Muhammed için kesinlikle STELLA Sharon Tours yerel bir firma ama çok ilgililer.Özellikle Dalış hocamın Hasan mükemmel bir hoca ve Türkçe'ye çok hakim ve bizleri de çok seviyor.Madoo kardeşim de çok iyi bir kardeş.Birsonkaki gelişimde vazgeçilmezim STELLA tour özellikle Dalış hocası Hasan çok ŞÜKRANNNN",
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2t4emVHVmlaR3hUTW5Cb1JVTXdTekpyTkZGdE1XYxAB',
      author: 'netice_de_ben',
      lang: 'tr',
      text: 'Herşey çok güzeldi özellikle Cemal beye teşekkür ederim. İyiki bu turu seçmişiz.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xwbVN6Z3hYMHRrTnpVM01FdGhTa1V3V25aNVJuYxAB',
      author: 'Semih KARA',
      lang: 'tr',
      text: 'Muhammed(Messi) bayağı ilgiliydi çok yardımcı oldu çok teşekkür ediyoruz memnun kaldım herkese tavsiye ederim.Stella turdan Muhammet Beye de çok teşekkür ederim.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2sxWGJDMUtTVzl5V2xKclRGVjVhV3BaVVdsZlVuYxAB',
      author: 'emre tokgöz',
      lang: 'tr',
      text: 'Katıldığımız bu turda inanılmaz vakit geçirdik. Ras muhammed de yaptığımız dalış çok güzeldi ve ekip her zaman sizin güvenliğiniz için yanınızda. Her şey için teşekkürler.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2kxVk1HSkphMjFNZVRWU1JYcEdWM05EZURoelFWRRAB',
      author: 'utku erdem',
      lang: 'tr',
      text: 'Çok güzel ve çok eğlenceli turlar düzenleyen bir firma ve Muhammed’e gösterdiğin ilgi ve alaka için teşekkür ederim her akşam herhangi bir sorun varmıydı diye sorup herşeyimizle iligilendi. Ve aşırı güven vericiydi',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pSSVRXMWpUVGd0WVdadmJtbGlVRVJ3UWpndE1XYxAB',
      author: 'Tolga Ozturk',
      lang: 'tr',
      text: '2 ayrı tur organizasyonuna katıldım herikiaide gerçekten hiç sorunsuz geçti . Güvenebileceğiniz bir şirket',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21Sb1JXVlBUVGhOZEVWNE4xVlNhbFJsYjNabVRIYxAB',
      author: 'Mevlut Mergen',
      lang: 'tr',
      text: 'Çok güvenilir ve uygun fiyatlı bir firma Stella tour.. şarm el şeyh’teki tüm turlarımı Stella tur ile yaptım.\nStella Tour is a very reliable and affordable company. I did all my tours in Sharm El Sheikh with Stella Tour.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25CR09XNW5jSGhSVUZsT1FqTjBlbEZtU0VwSE4zYxAB',
      author: 'Naira RaShaD',
      lang: 'en',
      text: '​Top-notch service and seamless planning for  getaway. A trustworthy company that truly cares about its clients—I will definitely book with them again.',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25Sek56SlphM2xvYkhZNGQyZExUekYzVmxOME4wRRAB',
      author: 'Shak Ali',
      lang: 'en',
      text: "Our guide was brilliant, very professional, Knowledgeable, felt very safe and welcoming.\nThe guide / tour wasn't rushed and paid attention to detail. I would highly recommend 10000%",
    },
  ],
  ar: [
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT201a2JsSnVVelpoWTBVeE0xUlViWEZxVHpWS2NtYxAB',
      author: 'هدى الدوسري',
      lang: 'ar',
      text: 'الرخله اكثر من جميله وشكرا ل محمد عوض  وجمال مررره.  ذووق وتعامل وكل الطاقم روعه ومتعاون',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pkYVEzRTRWbTV2VlVJemFVRjRPWFJqVTJsaFNYYxAB',
      author: 'Rayan Iraqi',
      lang: 'ar',
      text: 'احلى تجربة  و استاف على. مكتب متعاونين جدا انصح جميع بذهاب و استمتاع مع هذا الشركة',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21sWGExTnBkRGxhTFhsSWN6VmlZbFZ2ZVZkd1FuYxAB',
      author: 'هيما ابو خليل',
      lang: 'ar',
      text: 'بصراحه اول مره نستمتع كده بالبحر والاولاد والمدام نفسهم يعيده الرحله دي تاني وبشكر تيم الرحله ماشاء الله عاملين مجهود جبار شكره ليكم',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pkT1MyWlpRbmxLY1hCRk1GaERSMFppTWtGMlFVRRAB',
      author: 'Fady Azarena',
      lang: 'ar',
      text: 'رحله جميله جدا ومركب نضيفه اوووى والاسطف كل شويه يسألوك عايز حاجه ومعاملته فى منتهى الذوق والاحترام',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2taVlpEbFZZamRGVTJsU1NUbFhjRXhzV2tkTWFIYxAB',
      author: 'Mohammed Fraihi',
      lang: 'ar',
      text: 'الحمد لله اليوم كان جميل والغطس مره رائع والشباب محترمين جدا والاسنوركل جميل وكل حاجه',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2t4UVFrVkVSblJrVFdoSlRsSkVSbUkxVDBOcGFVRRAB',
      author: 'Ahd Ishtay',
      lang: 'ar',
      text: 'افضل تعامل واحسن مرشد (ميسي)\nطلع معانا كنا عيلة برايڤت وطلعنا احلى رحلة عالشروق',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2xNMVVHeHZNMjVNWkhGNVV6VXlSMVpYYmpoRVRHYxAB',
      author: 'layal khaled',
      lang: 'ar',
      text: 'ماشاء الله الشركة والمكان ولا غلطه كله مرتب ومزبط وبويكه ما قصررر ابداً',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25KdFZWbHZSM2hxVkRCNGVXRkphRWh6YUhKeGFIYxAB',
      author: 'omar mohamed',
      lang: 'ar',
      text: 'ماشاءالله ايشي مرتب والتنظيم ولا غلطة كله فخم❤️ بويكا ما قصر معانا❤️❤️❤️',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT21weU1VUTBjMmRYWVZWRFlXYzBTbFV6UkhabUxXYxAB',
      author: 'Dania Nanish',
      lang: 'ar',
      text: 'تجربة جميلة واخص بالذكر الغواصين احمد وتيتو اخلاق عالية ومهارة مميزة جدة بالغوص شعرت بالامان معهم رغم خوفي من التجربة',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT214bVExaHBVVmxtYjBSZldXcDZOM2RwWTFKRlRIYxAB',
      author: 'عمرو محمد',
      lang: 'ar',
      text: 'يخت يونا تحفه واكتر حاجه عجبتني مضافة المكان والتيييم وشكر خاص لتيم اليخت كابتن فارس',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT2pORGNFdDZNemM1T1dOSmRHMWFTVFpGVTNWeloyYxAB',
      author: 'alaa johar',
      lang: 'ar',
      text: 'احلى رحله ومعامله روعه وجميله جدا جماعه محترمين جدا احنا انبسطنا كثير ورح نعيدها ان شاء الله',
    },
    {
      id: 'Ci9DQUlRQUNvZENodHljRjlvT25kT2EwOTRWakozT1hKbWVIcE9iMngyVURWdFJrRRAB',
      author: 'khalid enddam',
      lang: 'ar',
      text: 'السلام عليكم انا اسمي خالد من المغرب بحب اتشكر شركه لكشري  دايف خصوصا الاخ خالد رجل شاطر\nفالروالسرفيس ممتاز',
    },
  ],
};

export function quotesFor(locale: string): GuestQuote[] {
  return guestQuotes[locale] ?? guestQuotes.en ?? [];
}
