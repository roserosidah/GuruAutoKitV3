import type { Jenjang } from '../types';

export const BTU_ROOT_FOLDER_URL =
  'https://drive.google.com/drive/folders/1im355GYZfrBz9S8JuU_FHComBGGddG22?usp=sharing';

export type BtuSubjectKey =
  | 'akidah'
  | 'quran_hadis'
  | 'bahasa_arab'
  | 'fikih'
  | 'ski';

export const BTU_SUBFOLDERS: Record<
  BtuSubjectKey,
  { folderId: string; folderTitle: string }
> = {
  akidah: {
    folderId: '1Ju8QTDMOXR3k1qN87-IWmlYv6U-c_qfN',
    folderTitle: 'Buku Mapel Akidah Akhlak Siswa MI, MTs, dan MA',
  },
  quran_hadis: {
    folderId: '1u4Tx7rJ1ya5Q5ePW_duu1cDOQfHTaUX6',
    folderTitle: 'Buku Mapel Al-Quran Hadits Siswa MI, MTs, dan MA',
  },
  bahasa_arab: {
    folderId: '1N7qJysMNw2d9eP06JVf00HV9BYDIkSgN',
    folderTitle: 'Buku Mapel Bahasa Arab Siswa MI, MTs, dan MA',
  },
  fikih: {
    folderId: '1TxhO6UMgbUVvHq17O024JGdE0e5WaO8Q',
    folderTitle: 'Buku Mapel Fikih Siswa MI, MTs, dan MA',
  },
  ski: {
    folderId: '1K889ciujPlBjXqP2LAu8GMMOc5yM5YRu',
    folderTitle: 'Buku Mapel SKI Siswa MI, MTs, dan MA',
  },
};

export const BTU_PDF_FILES: Record<
  BtuSubjectKey,
  Record<string, { fileId: string; title: string }>
> = {
  akidah: {
    '1': { fileId: '15OtVn0n3ym_JjaOAZyX6CvtzvcjJvg4t', title: 'Akidah Akhlak Kelas 1.pdf' },
    '2': { fileId: '1YxH2BfXUXoGe6tLfDU-P6SErSl4kuVtd', title: 'Akidah Akhlak Kelas 2.pdf' },
    '3': { fileId: '13PXKY2JlOvLdhTGjkxmgh6I-rsbc_5fZ', title: 'Akidah Akhlak Kelas 3.pdf' },
    '4': { fileId: '1RmtK16w_zGmGc9MQMp6qzwU-pfV8qoLw', title: 'Akidah Akhlak Kelas 4.pdf' },
    '5': { fileId: '128_rFFhvyL6NzZSKpbP8PdNcgLg-maCs', title: 'Akidah Akhlak Kelas 5.pdf' },
    '6': { fileId: '17qiq9tEJQKNUa75ws70nuGsuXbIFPJeD', title: 'Akidah Akhlak Kelas 6.pdf' },
    '7': { fileId: '1jLpFpjNbwoPL7serJrgaVigBeZUg9aB5', title: 'Akidah Akhlak Kelas 7.pdf' },
    '8': { fileId: '1tdMxxW53-Cro2N_2P9z7hsqPBccfg0B7', title: 'Akidah Akhlak Kelas 8.pdf' },
    '9': { fileId: '11FgOUDUm9HMb2FRE7xb07Z0trxLXUvE3', title: 'Akidah Akhlak Kelas 9.pdf' },
    '10': { fileId: '1yeHi5oxW8lrA9pEsNr7ZlpxDig34mIRh', title: 'Akidah Akhlak Kelas 10.pdf' },
    '11': { fileId: '1y81C78weO_zC5ym0icGCo8S_IG7Ylbmk', title: 'Akidah Akhlak Kelas 11.pdf' },
    '12': { fileId: '12GJ7rVMRyOd6nNqKpAXz040kY-i8gVBx', title: 'Akidah Akhlak Kelas 12.pdf' },
  },
  quran_hadis: {
    '1': { fileId: '1mmVLXkDSZ5KCAIYb6qmeRNlxr_lEXRr1', title: 'Alquran Hadis Kelas 1.pdf' },
    '2': { fileId: '1Kw9jNfsVn3OlFPNdTVyjjOdE0pk3daLW', title: 'Alquran Hadis Kelas 2.pdf' },
    '3': { fileId: '11kg1JxLi8Oxr6M5v6Y-73FeGjQu-HtZ5', title: 'Alquran Hadis Kelas 3.pdf' },
    '4': { fileId: '1IOVMnjAc-tiUgqfyp7ZcnUAVWcGhEamj', title: 'Alquran Hadis Kelas 4.pdf' },
    '5': { fileId: '1hO3h_HH1so7tdDopQsbMKvylPwUv8v6T', title: 'Alquran Hadis Kelas 5.pdf' },
    '6': { fileId: '1kh4Md3I4Rf-piYIZNR2gSc-HqH51bmAS', title: 'Alquran Hadis Kelas 6.pdf' },
    '7': { fileId: '1Vqd5YCuoanmq-mZXXHFEaMEoPO1ts-vQ', title: 'Alquran Hadis Kelas 7.pdf' },
    '8': { fileId: '16RbNDfSz6cvO4WVHEIg3gwo49wv6deIK', title: 'Alquran Hadis Kelas 8.pdf' },
    '9': { fileId: '1UL4Kz5MuMcWh_tDTTx2KUwxj2n1X2CCs', title: 'Alquran Hadis Kelas 9.pdf' },
    '10': { fileId: '1M_MkGdO1AHhOGxQdbw1cc4n45uqjH7dR', title: 'Alquran Hadis Kelas 10.pdf' },
    '11': { fileId: '1nzZgstiSJ53c_IEi9yFaQDqtawl72qOZ', title: 'Alquran Hadis Kelas 11.pdf' },
    '12': { fileId: '1BYYzX26dOBYF6h2i5CzD4WnxseEx0nnF', title: 'Alquran Hadis Kelas 12.pdf' },
  },
  bahasa_arab: {
    '1': { fileId: '1jWXMurFkB52S2vV-LzHVAeqIxdaZJpmS', title: 'Bahasa Arab Kelas 1.pdf' },
    '2': { fileId: '11EBEKtL2XLuXmqnXqKqcI3b-oe2oPo8l', title: 'Bahasa Arab Kelas 2.pdf' },
    '3': { fileId: '1uyiQHYFs7eHdc6vrSvQXSTPkWyPQoPIe', title: 'Bahasa Arab Kelas 3.pdf' },
    '4': { fileId: '1Q3USRGMyJ0EzExZGQnqI4BtXn7Djwxma', title: 'Bahasa Arab Kelas 4.pdf' },
    '5': { fileId: '1YT4bZVKauPTmcCDIqMileJ-b7gMvzrl5', title: 'Bahasa Arab Kelas 5.pdf' },
    '6': { fileId: '1v3FQQm3GG9Z1UaStbada0JFRqvdhYoGD', title: 'Bahasa Arab Kelas 6.pdf' },
    '7': { fileId: '10-eiHPs4QEwx1I1FyHabgooMSObq2duZ', title: 'Bahasa Arab Kelas 7.pdf' },
    '8': { fileId: '1ZlHDqV_YMP8x45x9LeZJ70RJkEMrQolx', title: 'Bahasa Arab Kelas 8.pdf' },
    '9': { fileId: '1Enj1qYE9JYQ9sl40cLjnpo4Ux8-bi0gl', title: 'Bahasa Arab Kelas 9.pdf' },
    '10': { fileId: '1GgmyZo8_ICHdil6lOsaSZCXMIs_mKxoG', title: 'Bahasa Arab Kelas 10.pdf' },
    '11': { fileId: '1O6EUiD9PzGt6ojNJOOPio7N2Yc2COSwU', title: 'Bahasa Arab Kelas 11.pdf' },
    '12': { fileId: '1W2us214iUtvaxTd2VNbfbk2WHD84jItG', title: 'Bahasa Arab Kelas 12.pdf' },
  },
  fikih: {
    '1': { fileId: '1k8trW60NpJTXKkIYT9rGYJX68m8F5_dg', title: 'Fikih Kelas 1.pdf' },
    '2': { fileId: '139FNodtMQmZ1ti8-XAO4ziGYrxTL85DP', title: 'Fikih Kelas 2.pdf' },
    '3': { fileId: '1L3FnqYoCitX9DRdC5t9-0vF6LBbDgGvQ', title: 'Fikih Kelas 3.pdf' },
    '4': { fileId: '1W57r9wkZugde5urSnmwxH0p8HqVTT5un', title: 'Fikih Kelas 4.pdf' },
    '5': { fileId: '16n-W0Ldy_JO9zfBa3BYxUjGeSawaMVm_', title: 'Fikih Kelas 5.pdf' },
    '6': { fileId: '1QtciGyYzeYsfASEg7SCZgLBy2tDcr2Je', title: 'Fikih Kelas 6.pdf' },
    '7': { fileId: '1j0rO_2KAEmrENvgw9BG2AB2SMbMwncsA', title: 'FIKIH Kelas 7.pdf' },
    '8': { fileId: '1vQNUzOuN2SEj5SqLCduONNHo2xtzVjXb', title: 'FIKIH Kelas 8.pdf' },
    '9': { fileId: '1jdNUI0g0qs1xk4ShYI-b4WaACuGfUBAy', title: 'FIKIH Kelas 9.pdf' },
    '10': { fileId: '1w-wyKpe37-ePXm4lagaHyet9Tu0j4ubY', title: 'FIKIH Kelas 10.pdf' },
    '11': { fileId: '16q9AVFaBTQdUePdV2AveYyDl45KWJV7E', title: 'FIKIH Kelas 11.pdf' },
    '12': { fileId: '1hCO5AinWR-qRIT5zPjIJCVxtgfeN0owh', title: 'FIKIH Kelas 12.pdf' },
  },
  ski: {
    '3': { fileId: '14YDP7S6atb53AEYD41C2ETtCO1iFQhVD', title: 'SKI Kelas 3.pdf' },
    '4': { fileId: '1iB3ujPHySjNzawdrTkC3aJIi0p_ooOOB', title: 'SKI Kelas 4.pdf' },
    '5': { fileId: '1byd_2DVFreAGKafH1xRAbsUwhSZh4N21', title: 'SKI Kelas 5.pdf' },
    '6': { fileId: '1_2-xmCDN59Pm9_RlZYW6rFgFTST-i2VS', title: 'SKI Kelas 6.pdf' },
    '7': { fileId: '1fWrQpmyxPGOriCw7CycxBHePohp3TgQY', title: 'SKI Kelas 7.pdf' },
    '8': { fileId: '1bJxBDl72zqZ9RTbGxRNlUclEEG38N68u', title: 'SKI Kelas 8.pdf' },
    '9': { fileId: '1ygPuJxAEti9W7FtfLQLcnJ6Z4wvMHg05', title: 'SKI Kelas 9.pdf' },
    '10': { fileId: '1iJcMm49Zuk0NMkAuWx2zNk0ocYGfEV6Q', title: 'SKI Kelas 10.pdf' },
    '11': { fileId: '10ssO5AggX7zqUyhArdA0WSzShW0ntwu9', title: 'SKI Kelas 11.pdf' },
    '12': { fileId: '1vkZQ-empgoIbCNUURfPBrzURAsTNYvC8', title: 'SKI Kelas 12.pdf' },
  },
};

export const BTU_CHAPTERS: Record<
  BtuSubjectKey,
  Record<string, { gasal: string[]; genap: string[] }>
> = {
  akidah: {
    '1': {
      gasal: [
        'Dua Kalimah Syahadat',
        'Kalimat Thayyibah (Basmalah) dan Hamdalah',
        'Mengenal Allah melalui Asmaul Husna (Ar-Rahman, Ar-Rahim)',
        'Hidup Sehat dan Bersih serta Adab ke Kamar Mandi dan Berpakaian',
        'Kisah Keteladanan Nabi Muhammad Saw.',
      ],
      genap: [
        'Rukun Iman',
        'Al-Asmaul Husna (Al-Ahad, Al-Khaliq)',
        'Adab Belajar serta Adab kepada Orang Tua dan Guru',
        'Berkata Baik, Jujur, dan Budaya Antre',
        'Menghindari Akhlak Tercela (Berbicara Kotor dan Berbohong)',
      ],
    },
    '2': {
      gasal: [
        'Kalimat Thayyibah (Taawudz)',
        'Mengenal Allah melalui Asmaul Husna (Al-Hafiz, Al-Wali)',
        'Berakhlak Terpuji: Berterima Kasih, Rendah Hati, dan Santun',
        'Adab Bersin, Menguap, Makan, dan Minum',
        'Kisah Keteladanan Nabi Nuh a.s.',
      ],
      genap: [
        'Al-Asmaul Husna (Al-Alim, Al-Khabir)',
        'Beriman kepada Kitab-Kitab Allah Swt.',
        'Santun dan Menghargai Teman',
        'Menghindari Akhlak Tercela (Egois, Berkata Kasar, Berbohong)',
        'Kisah Keteladanan Nabi Musa a.s.',
      ],
    },
    '3': {
      gasal: [
        'Mensyukuri Nikmat Allah (Kalimat Thayyibah Subhanallah & MasyaAllah)',
        'Mengenal Allah melalui Asmaul Husna (Ar-Razzaq, Al-Wahhab)',
        'Beriman kepada Malaikat Allah Swt.',
        'Taat dan Patuh kepada Allah, Orang Tua, dan Guru',
        'Kisah Keteladanan Nabi Ismail a.s.',
      ],
      genap: [
        'Kalimat Thayyibah (Allahu Akbar)',
        'Mengenal Asmaul Husna (Al-Kabir, Al-Adhim)',
        'Beriman kepada Surga dan Neraka',
        'Akhlak Terpuji: Pantang Menyerah, Pemberani, dan Tolong-Menolong',
        'Adab terhadap Tetangga dan Lingkungan serta Kisah Nabi Ibrahim a.s.',
      ],
    },
    '4': {
      gasal: [
        'Indahnya Kalimat Thayyibah (Subhanallah, MasyaAllah, Allahu Akbar / Hauqalah)',
        'Mengenal Allah melalui Asmaul Husna (Al-Malik, Al-Aziz, Al-Quddus)',
        'Beriman kepada Kitab dan Rasul Allah Swt.',
        'Indahnya Berperilaku Terpuji (Amanah, Jujur, dan Istikamah)',
        'Kisah Keteladanan Nabi Yusuf a.s. / Bilal bin Rabah',
      ],
      genap: [
        'Mengucapkan Salam dan Kalimat Thayyibah dalam Keseharian',
        'Mengenal Asmaul Husna (As-Salam, Al-Mumin)',
        'Menghindari Sifat Tercela (Ananiah, Ghibah, Sombong, dan Hasad / Munafik)',
        'Adab Bertamu, Menerima Tamu, dan Berteman',
        'Kisah Keteladanan Nabi Ayyub a.s. / Tsa’labah',
      ],
    },
    '5': {
      gasal: [
        'Memohon Pertolongan Allah dengan Kalimat Hauqalah',
        'Mengenal Asmaul Husna (Al-Qawiyyu, Al-Qayyum)',
        'Beriman kepada Hari Akhir (Kiamat)',
        'Adab Bertamu dan Menjaga Sikap Teguh Pendirian, Dermawan, Tawakal',
        'Kisah Keteladanan Nabi Ibrahim a.s. / Qarun',
      ],
      genap: [
        'Kalimat Tarji’ (Inna lillahi wa inna ilaihi raji’un)',
        'Mengenal Asmaul Husna (Al-Muhyi, Al-Mumit, Al-Ba’its)',
        'Akhlak Terpuji: Disiplin, Mandiri, dan Peduli',
        'Menghindari Sifat Tercela: Kikir dan Serakah',
        'Kisah Keteladanan Nabi Sulaiman a.s.',
      ],
    },
    '6': {
      gasal: [
        'Bersihkan Hati dengan Kalimat Istighfar',
        'Mengenal Asmaul Husna (Al-Ghaffar, Al-Afuww)',
        'Beriman kepada Qada dan Qadar Allah Swt.',
        'Akhlak Terpuji: Pemaaf, Tanggung Jawab, Adil, dan Bijaksana',
        'Menghindari Akhlak Tercela: Pemarah, Fasik, dan Pilih Kasih',
      ],
      genap: [
        'Mengenal Kalimat Tahlil (La ilaha illallah)',
        'Mengenal Asmaul Husna (Al-Wahid, Al-Ahad, As-Shamad)',
        'Kasih Sayang terhadap Binatang dan Tumbuhan (Alam-Ku)',
        'Akhlak Terpuji: Sabar dan Taubat',
        'Kisah Keteladanan Nabi Ayyub a.s. dan Nabi Yunus a.s.',
      ],
    },
    '7': {
      gasal: [
        'Akidah Islam (Iman, Islam, dan Ihsan)',
        'Sifat-Sifat Allah Swt. (Wajib, Mustahil, Jaiz)',
        'Akhlak Terpuji: Taubat, Taat, Istikamah, dan Ikhlas',
        'Adab Salat dan Berzikir',
        'Kisah Keteladanan Nabi Sulaiman a.s.',
      ],
      genap: [
        'Mengenal Allah melalui Asmaul Husna (Al-Aziz, Al-Basit, Al-Ghaniy, Ar-Ra’uf, Al-Barr, Al-Fattah, Al-Adl, Al-Qayyum, Al-Latif, Al-Hakim)',
        'Iman kepada Malaikat Allah dan Makhluk Gaib (Jin, Iblis, Setan)',
        'Menghindari Akhlak Tercela: Riya’ dan Nifaq',
        'Adab Membaca Al-Qur’an dan Berdoa',
        'Kisah Keteladanan Nabi Ibrahim a.s.',
      ],
    },
    '8': {
      gasal: [
        'Al-Qur’an dan Keistimewaannya',
        'Mukjizat dan Kejadian Luar Biasa Lainnya (Karomah, Ma’unah, Irhas)',
        'Akhlak Terpuji kepada Diri Sendiri (Ikhtiar, Tawakal, Sabar, Syukur, Qanaah)',
        'Menghindari Akhlak Tercela (Ananiah, Putus Asa, Ghadhab, Tamak)',
        'Adab kepada Orang Tua dan Guru serta Kisah Nabi Musa a.s.',
      ],
      genap: [
        'Keteladanan Rasul Ulul Azmi dan Sifat-Sifat Rasul',
        'Akhlak Terpuji kepada Sesama (Husnuzan, Tawaduk, Tasamuh, Ta’awun)',
        'Menghindari Akhlak Tercela kepada Sesama (Hasad, Dendam, Ghibah, Fitnah, Namimah)',
        'Adab Bersosial Media dalam Pandangan Islam',
        'Keteladanan Sahabat Abu Bakar ash-Shiddiq r.a.',
      ],
    },
    '9': {
      gasal: [
        'Iman kepada Hari Akhir dan Alam Gaib yang Berhubungan dengannya',
        'Akhlak Terpuji kepada Diri Sendiri (Berilmu, Kerja Keras, Kreatif, Produktif, Inovatif)',
        'Adab Bergaul dengan Saudara, Teman, dan Tetangga',
        'Keteladanan Sahabat Umar bin Khattab r.a. dan Aisyah r.a.',
      ],
      genap: [
        'Iman kepada Qada dan Qadar',
        'Menghindari Perilaku Menyimpang dalam Pergaulan Remaja',
        'Adab Berjalan, Berpakaian, Makan, dan Minum',
        'Keteladanan Sahabat Utsman bin Affan r.a. dan Ali bin Abi Thalib r.a.',
      ],
    },
    '10': {
      gasal: [
        'Menghindari Sifat Tercela (Hubb ad-Dunya, Hasad, Ujub, Sombong, Riya’)',
        'Mengenal Sifat-Sifat Allah (Nafsiyah, Salbiyah, Ma’ani, Ma’nawiyah, dan Jaiz)',
        'Tobat sebagai Pondasi Akhlak Mulia',
        'Berbakti kepada Orang Tua dan Guru (Birrul Walidain)',
        'Kisah Teladan Nabi Luth a.s.',
      ],
      genap: [
        'Memahami Al-Asmaul Husna (Al-Karim, Al-Mu’min, Al-Wakil, Al-Matin, Al-Jami’, Al-Hafiz, Ar-Rafi’, Al-Wahhab, Ar-Raqib, Al-Mubdi’, Al-Muhyi, Al-Hayyu, Al-Qayyum, Al-Akhir, Al-Mujib, Al-Awwal)',
        'Islam Wasathiyah (Moderasi Beragama)',
        'Menghindari Nafsu Syahwat dan Ghadhab serta Membiasakan Hikmah, Iffah, Syaja’ah, dan Adalah',
        'Adab Menjenguk Orang Sakit',
      ],
    },
    '11': {
      gasal: [
        'Munculnya Ilmu Kalam dan Latar Belakang Peristiwa Tahkim',
        'Aliran-Aliran Ilmu Kalam (Khawarij, Murji’ah, Syi’ah, Jabariyah, Qadariyah, Mu’tazilah, Asy’ariyah, Maturidiyah)',
        'Menghindari Dosa Besar (Membunuh, Liwath/LGBT, Khamr, Judi, Mencuri, Durhaka, Zina, Riba)',
        'Adab Berpakaian, Berhias, Perjalanan, Bertamu, dan Menerima Tamu',
        'Kisah Teladan Fatimah az-Zahra dan Uways al-Qarni',
      ],
      genap: [
        'Tasawuf dalam Islam (Syariat, Tarekat, Hakikat, Makrifat) & Tokoh Sufi',
        'Akhlak Pergaulan Remaja dalam Islam',
        'Menghindari Israf, Tabdzir, dan Bakhil',
        'Kematian dan Kehidupan Alam Barzakh',
        'Keteladanan Sahabat Abdurrahman bin Auf dan Abu Dzar al-Ghifari',
      ],
    },
    '12': {
      gasal: [
        'Cerminan Nilai Mulia Asmaul Husna (Al-Afuww, Ar-Razzaq, Al-Malik, Al-Hasib, Al-Hadi, Al-Khaliq, Al-Hakim)',
        'Kunci Kerukunan: Ukhuwah, Tasamuh, Musawah, Tawasuth',
        'Menghindari Penyakit Hati (Nifaq, Keras Hati, Ghadhab)',
        'Etika Bergaul dengan Orang yang Lebih Tua, Sebaya, Lebih Muda, dan Lawan Jenis',
        'Keteladanan Imam Mazhab Fikih (Abu Hanifah, Malik, Syafi’i, Ahmad bin Hanbal)',
      ],
      genap: [
        'Akhlak Terpuji: Kompetisi dalam Kebaikan (Fastabiqul Khairat), Optimis, Dinamis, Inovatif, Kreatif',
        'Menghindari Fitnah, Namimah, Hoaks, dan Ghibah',
        'Adab Membaca Al-Qur’an dan Berdoa dalam Kehidupan Modern',
        'Keteladanan Tokoh Islam Nusantara (Kyai Kholil Bangkalan, KH. Hasyim Asy’ari, KH. Ahmad Dahlan)',
      ],
    },
  },
  quran_hadis: {
    '1': {
      gasal: [
        'Aku Cinta Al-Qur’an (Huruf Hijaiyah dan Harakat)',
        'Surah Al-Fatihah',
        'Surah An-Nas dan Al-Falaq',
        'Surah Al-Ikhlas',
      ],
      genap: [
        'Huruf Hijaiyah Berharakat Tanwin',
        'Surah Al-Lahab dan An-Nasr',
        'Hadis tentang Kebersihan',
      ],
    },
    '2': {
      gasal: [
        'Menulis Huruf Hijaiyah Secara Terpisah dan Bersambung',
        'Hukum Bacaan Ghunnah',
        'Surah Al-Fil dan Al-Humazah',
        'Hadis tentang Keutamaan Belajar Al-Qur’an',
      ],
      genap: [
        'Hukum Bacaan Al-Qamariyah dan Asy-Syamsiyah',
        'Surah Al-Asr dan At-Takatsur',
        'Hadis tentang Hormat kepada Orang Tua',
      ],
    },
    '3': {
      gasal: [
        'Surah Al-Fatihah / Surah Al-Humazah dan At-Takatsur',
        'Surah Al-Zalzalah',
        'Hukum Bacaan Qalqalah',
        'Hadis tentang Salat Berjamaah',
      ],
      genap: [
        'Surah Al-Qari’ah dan At-Tin',
        'Hukum Bacaan Mad Thabi’i',
        'Hadis tentang Persaudaraan',
      ],
    },
    '4': {
      gasal: [
        'Surah Al-Asr dan Al-Quraisy',
        'Surah Al-Ma’un dan At-Takatsur',
        'Hukum Bacaan Idzhar Halqi dan Ikhfa Haqiqi',
        'Hadis tentang Takwa dan Niat',
      ],
      genap: [
        'Surah Al-Qari’ah dan Al-Zalzalah',
        'Hukum Bacaan Idgham Bighunnah, Bilaghunnah, dan Iqlab',
        'Hadis tentang Silaturahmi',
      ],
    },
    '5': {
      gasal: [
        'Surah Al-Adiyat dan At-Tin',
        'Hukum Bacaan Mim Sukun (Ikhfa Syafawi, Idgham Mimi, Idzhar Syafawi)',
        'Hadis tentang Menyayangi Anak Yatim',
      ],
      genap: [
        'Surah Al-Humazah dan Al-Bayyinah',
        'Hukum Bacaan Waqaf dan Washal',
        'Hadis tentang Ciri-Ciri Orang Munafik',
      ],
    },
    '6': {
      gasal: [
        'Surah Al-Alaq',
        'Surah Al-Qadr',
        'Hukum Bacaan Tafkhim, Tarqiq, dan Jawazul Wajhain',
        'Hadis tentang Keutamaan Memberi (Tangan di Atas)',
      ],
      genap: [
        'Surah Ad-Duha dan Al-Insyirah',
        'Hadis tentang Amal Saleh yang Tidak Terputus (Sedekah Jariyah, Ilmu Bermanfaat, Anak Saleh)',
      ],
    },
    '7': {
      gasal: [
        'Al-Qur’an dan Hadis Pedoman Hidupku',
        'Kekuasaan dan Rahmat Allah Swt. (QS. Asy-Syams: 1-10, Ali Imran: 190 & Hadis)',
        'Pemurah Menjauhi Kikir (QS. Al-Lail: 1-11 & Hadis)',
      ],
      genap: [
        'Mad Thabi’i, Mad Wajib Muttashil, dan Mad Jaiz Munfashil',
        'Optimis dan Sabar Menghadapi Ujian (QS. Al-Balad & Az-Zumar: 53)',
        'Menggapai Rida Allah dengan Sikap Sabar dan Syukur',
      ],
    },
    '8': {
      gasal: [
        'Mad ‘Iwad, Mad Layyin, dan Mad ‘Aridh Lissukun',
        'Berbagi Infak dan Sedekah dengan Ikhlas (QS. Al-Fajr: 15-18, Al-Baqarah: 254, 261)',
        'Menguatkan Iman dengan Berbagi (Hadis tentang Infak)',
      ],
      genap: [
        'Hukum Bacaan Mad Shilah, Mad Badal, Mad Tamkin, dan Mad Farqi',
        'Keseimbangan Dunia dan Akhirat (QS. Al-A’la: 14-19, Al-Qasas: 77)',
        'Hadis tentang Hubungan Kehidupan Dunia dan Akhirat',
      ],
    },
    '9': {
      gasal: [
        'Hukum Bacaan Mad Lazim Mukhaffaf/Mutsaqqal Kilmi & Harfi',
        'Jujur dalam Muamalah (QS. Al-Muthaffifin: 1-17, Al-An’am: 152 & Hadis)',
        'Menghindari Kecurangan dalam Timbangan dan Jual Beli',
      ],
      genap: [
        'Hukum Bacaan Gharib dalam Al-Qur’an (Imalah, Isymam, Tashil, Naql, Mad/Qashr)',
        'Semangat Menuntut Ilmu untuk Meraih Martabat Mulia (QS. Abasa: 1-10, Al-Mujadilah: 11 & Hadis)',
      ],
    },
    '10': {
      gasal: [
        'Al-Qur’an sebagai Wahyu Allah dan Bukti Keotentikannya',
        'Sejarah Penurunan dan Penulisan Al-Qur’an',
        'Al-Qur’an Mukjizat Terbesar Nabi Muhammad Saw.',
        'Pokok-Pokok Isi Al-Qur’an dan Struktur Ayat-Surah',
      ],
      genap: [
        'Hadis, Sunnah, Khabar, dan Atsar serta Kedudukannya',
        'Sejarah Perkembangan dan Penghimpunan Hadis',
        'Unsur-Unsur Hadis (Sanad, Matan, Rawi) dan Pembagian Hadis (Sahih, Hasan, Da’if)',
        'Tokoh-Tokoh Muhadditsin dan Kitab Hadis Utama',
      ],
    },
    '11': {
      gasal: [
        'Manusia sebagai Hamba dan Khalifah Allah di Bumi',
        'Berbakti kepada Orang Tua dan Guru dalam Al-Qur’an dan Hadis',
        'Menghindari Pergaulan Bebas dan Perbuatan Keji',
        'Toleransi dan Etika Bermasyarakat dalam Islam',
      ],
      genap: [
        'Kewajiban Menuntut Ilmu dan Mengembangkan Iptek',
        'Bertanggung Jawab Menjaga Amanah dan Kepemimpinan',
        'Kompetisi dalam Kebaikan, Etos Kerja, dan Dinamika Sosial',
        'Makanan yang Halal dan Thayyib',
      ],
    },
    '12': {
      gasal: [
        'Membudayakan Pola Hidup Sederhana dan Menyantuni Dhuafa',
        'Sabar dan Tabah Menghadapi Ujian serta Cobaan',
        'Menjaga Kelestarian Lingkungan Hidup',
        'Pengembangan Ilmu Pengetahuan dan Teknologi (Iptek)',
      ],
      genap: [
        'Kewajiban Berdakwah dan Amar Ma’ruf Nahi Munkar secara Santun',
        'Musyawarah, Demokrasi, dan Keadilan Sosial dalam Islam',
        'Bersikap Jujur, Adil, dan Profesional dalam Bekerja',
      ],
    },
  },
  bahasa_arab: {
    '1': {
      gasal: ['التَّعَارُفُ (Perkenalan)', 'أُسْرَتِي (Keluargaku)', 'هِوَايَتِي (Hobiku)'],
      genap: ['بَيْتِي (Rumahku)', 'أَسْمَاءُ الْفَوَاكِهِ (Nama Buah-buahan)', 'اَلْأَلْوَانُ (Warna-warna)'],
    },
    '2': {
      gasal: ['أَفْرَادُ الْمَدْرَسَةِ (Warga Sekolah)', 'اَلْأَدَوَاتُ الْمَدْرَسِيَّةُ (Peralatan Sekolah)', 'اَلزِّيُّ الْمَدْرَسِيُّ (Seragam Sekolah)'],
      genap: ['وَسَائِلُ الْمُوَاصَلَاتِ (Alat Transportasi)', 'أَثَاثُ الْمَنْزِلِ (Perabotan Rumah)', 'اَلْمَنَاظِرُ الطَّبِيْعِيَّةُ (Pemandangan Alam)'],
    },
    '3': {
      gasal: ['اَلْمَوَادُّ الدِّرَاسِيَّةُ (Mata Pelajaran)', 'أَسْمَاءُ الْحَيَوَانَاتِ (Nama Hewan)', 'اَلْأَمْرَاضُ (Macam-macam Penyakit)'],
      genap: ['اَلرِّيَاضَةُ (Olahraga)', 'أَصْدِقَائِي (Teman-temanku)', 'اَلْحَدِيْقَةُ (Kebun/Taman)'],
    },
    '4': {
      gasal: ['اَلْعُنْوَانُ (Alamat)', 'اَلْمِهْنَةُ (Profesi/Pekerjaan)', 'آمَالِي (Cita-citaku)'],
      genap: ['أَفْرَادُ الْأُسْرَةِ (Anggota Keluarga)', 'فِي الْبَيْتِ (Di Rumah)', 'أُحِبُّ إِنْدُوْنِيْسِيَا (Aku Cinta Indonesia)'],
    },
    '5': {
      gasal: ['أَعْضَاءُ الْجِسْمِ (Anggota Tubuh)', 'اَلْمِهْنَةُ (Profesi)', 'حَدِيْقَةُ الْحَيَوَانَاتِ (Kebun Binatang)'],
      genap: ['فِي غُرْفَةِ الْاِسْتِقْبَالِ وَغُرْفَةِ الْمُذَاكَرَةِ (Ruang Tamu & Belajar)', 'فِي الْمَعْمَلِ وَمَكْتَبَةِ الْمَدْرَسَةِ (Lab & Perpustakaan)', 'فِي الْمَقْصَفِ (Di Kantin)'],
    },
    '6': {
      gasal: ['اَلسَّاعَةُ (Jam)', 'أُحِبُّ اللُّغَةَ الْعَرَبِيَّةَ (Aku Cinta Bahasa Arab)', 'أُحِبُّ الْأَنْشِطَةَ (Kegiatan)'],
      genap: ['اَلْعُطْلَةُ (Hari Libur)', 'اَلنُّزْهَةُ (Rekreasi)'],
    },
    '7': {
      gasal: ['التَّعَارُفُ (Perkenalan)', 'الْمَرَافِقُ الْمَدْرَسِيَّةُ (Fasilitas Sekolah)', 'الْأَدَوَاتُ الْمَدْرَسِيَّةُ (Peralatan Sekolah)'],
      genap: ['الْعُنْوَانُ (Alamat)', 'الْبَيْتُ (Rumah)', 'مِنْ يَوْمِيَّاتِ الْأُسْرَةِ (Aktivitas Keluarga)'],
    },
    '8': {
      gasal: ['اَلسَّاعَةُ (Jam/Waktu)', 'يَوْمِيَّاتُنَا (Aktivitas Sehari-hari)', 'اَلْهِوَايَةُ (Hobi)'],
      genap: ['اَلرِّيَاضَةُ (Olahraga)', 'اَلْمِهْنَةُ (Profesi)', 'عِيَادَةُ الْمَرِيْضِ (Menjenguk Orang Sakit)'],
    },
    '9': {
      gasal: ['رَأْسُ السَّنَةِ الْهِجْرِيَّةِ (Tahun Baru Hijriah)', 'اَلْحَفْلُ بِمَوْلِدِ الرَّسُوْلِ (Maulid Nabi)', 'نُزُوْلُ الْقُرْآنِ وَالْعِيْدَانِ (Nuzulul Qur’an & Dua Hari Raya)'],
      genap: ['جَمَالُ الطَّبِيْعَةِ (Keindahan Alam)', 'خَالِقُ الْعَالَمِ (Pencipta Alam)', 'اَلْحِفَاظُ عَلَى الْبِيْئَةِ (Menjaga Kelestarian Lingkungan)'],
    },
    '10': {
      gasal: ['التَّحِيَّاتُ وَالتَّعَارُفُ (Salam & Perkenalan)', 'اَلْأُسْرَةُ وَالْبَيْتُ (Keluarga & Rumah)', 'اَلْمَدْرَسَةُ (Sekolah)'],
      genap: ['اَلْحَيَاةُ الْيَوْمِيَّةُ (Kehidupan Sehari-hari)', 'اَلْهِوَايَةُ (Hobi)', 'اَلطَّعَامُ وَالشَّرَابُ (Makanan & Minuman)'],
    },
    '11': {
      gasal: ['اَلتَّسَوُّقُ (Berbelanja)', 'اَلصِّحَّةُ (Kesehatan)', 'اَلسَّفَرُ وَالسِّيَاحَةُ (Perjalanan & Wisata)'],
      genap: ['اَلْحَجُّ وَالْعُمْرَةُ (Haji dan Umrah)', 'تِكْنُوْلُوْجِيَا الْإِعْلَامِ وَالْاِتِّصَالِ (Teknologi Informasi & Komunikasi)', 'اَلْأَدْيَانُ فِي إِنْدُوْنِيْسِيَا (Agama-Agama di Indonesia)'],
    },
    '12': {
      gasal: ['اَلرِّيَاضَةُ (Olahraga)', 'اَلشَّبَابُ (Pemuda)', 'اَلشِّعْرُ الْعَرَبِيُّ (Syair Arab)'],
      genap: ['اَلْحَضَارَةُ الْإِسْلَامِيَّةُ (Peradaban Islam)', 'اَلدِّرَاسَةُ فِي الْجَامِعَةِ (Studi di Universitas)'],
    },
  },
  fikih: {
    '1': {
      gasal: ['Rukun Islam', 'Syahadatain', 'Bersuci dari Najis (Thaharah dan Istinja)'],
      genap: ['Tata Cara Wudu', 'Tata Cara Tayamum'],
    },
    '2': {
      gasal: ['Azan dan Ikamah', 'Ketentuan Salat Fardu Lima Waktu'],
      genap: ['Salat Berjamaah', 'Zikir dan Doa Sesudah Salat Fardu'],
    },
    '3': {
      gasal: ['Salat Sunnah Rawatib', 'Salat Jamak dan Qashar'],
      genap: ['Salat bagi Orang Sakit', 'Salat bagi Musafir di Kendaraan', 'Ketentuan Puasa Ramadan dan Amalan Sunnahnya'],
    },
    '4': {
      gasal: ['Tanda-Tanda Baligh dan Kewajibannya', 'Bersuci dari Hadas Besar (Mandi Wajib)', 'Ketentuan Khitan'],
      genap: ['Ketentuan Salat Jumat', 'Salat Dhuha', 'Salat Tahajud dan Salat Idain'],
    },
    '5': {
      gasal: ['Zakat Fitrah', 'Infak dan Sedekah', 'Manfaat Berbagi'],
      genap: ['Ketentuan Berkurban', 'Ketentuan Haji dan Umrah'],
    },
    '6': {
      gasal: ['Makanan Halal dan Haram', 'Minuman Halal dan Haram', 'Binatang yang Halal dan Haram Dikonsumsi'],
      genap: ['Ketentuan Jual Beli', 'Pinjam Meminjam (‘Ariyah)', 'Barang Temuan (Luqathah)'],
    },
    '7': {
      gasal: ['Alat-Alat Bersuci dan Thaharah dari Najis & Hadas', 'Ketentuan Salat Fardu Lima Waktu', 'Salat Berjamaah, Zikir, dan Doa'],
      genap: ['Ketentuan Salat Jumat', 'Salat Jamak dan Qashar', 'Salat dalam Keadaan Darurat', 'Salat Sunnah Mu’akkad dan Ghairu Mu’akkad'],
    },
    '8': {
      gasal: ['Sujud Sahwi, Sujud Syukur, dan Sujud Tilawah', 'Ketentuan Zakat Fitrah dan Zakat Mal', 'Ketentuan Puasa Wajib dan Sunnah', 'Iktikaf'],
      genap: ['Sedekah, Hibah, dan Hadiah', 'Ketentuan Haji dan Umrah', 'Makanan dan Minuman Halal serta Haram'],
    },
    '9': {
      gasal: ['Penyembelihan Hewan, Kurban, dan Akikah', 'Jual Beli, Khiar, Qiradh, dan Riba'],
      genap: ['Pinjam Meminjam (‘Ariyah), Utang Piutang, Gadai (Rahn), dan Upah (Ijarah)', 'Pengurusan Jenazah dan Dasar Ilmu Waris (Faraid)'],
    },
    '10': {
      gasal: ['Konsep Fikih dan Ibadah dalam Islam', 'Pengurusan Jenazah dan Hikmahnya', 'Zakat dan Pengelolaannya dalam Perundang-undangan', 'Haji dan Umrah'],
      genap: ['Kurban dan Akikah', 'Kepemilikan (Milkiyah) dan Akad dalam Islam', 'Transaksi Ekonomi Syariah (Jual Beli, Khiar, Salam, Istishna, Riba)'],
    },
    '11': {
      gasal: ['Jinayat (Pembunuhan, Qisas, Diyat, Kifarat)', 'Hudud (Zina, Qazaf, Khamr, Mencuri, Merampok, Bughat)', 'Peradilan Islam (Qadha) dan Saksi'],
      genap: ['Ketentuan Pernikahan (Munakahat) dalam Islam', 'Perceraian (Talak, Khuluk, Fasakh), Iddah, dan Rujuk', 'Ketentuan Waris (Faraid) dan Wasiat'],
    },
    '12': {
      gasal: ['Konsep Ushul Fikih dan Sumber Hukum Islam (Al-Qur’an, Hadis, Ijma’, Qiyas)', 'Sumber Hukum Mukhtalaf (Istihsan, Maslahah Mursalah, Istishab, ‘Urf)', 'Al-Hakim, Al-Hukmu, Al-Mahkum Fih, dan Al-Mahkum ‘Alaih'],
      genap: ['Kaidah-Kaidah Pokok Fikih (Al-Qawa’id Al-Khamsah)', 'Amar, Nahi, ‘Am, Khas, Mutlaq, Muqayyad, Mujmal, Mubayyan', 'Ijtihad, Ittiba’, Taqlid, dan Talfiq'],
    },
  },
  ski: {
    '3': {
      gasal: ['Tradisi Masyarakat Arab Sebelum Islam', 'Mata Pencaharian dan Agama Masyarakat Arab Pra-Islam', 'Masa Kanak-Kanak Nabi Muhammad Saw.'],
      genap: ['Masa Remaja dan Dewasa Nabi Muhammad Saw.', 'Peristiwa Kerasulan Nabi Muhammad Saw.', 'Bukti Kerasulan Nabi Muhammad Saw.'],
    },
    '4': {
      gasal: ['Ketabahan Nabi Muhammad Saw. dan Para Sahabat dalam Berdakwah', 'Kepribadian Nabi Muhammad Saw. sebagai Rahmat bagi Seluruh Alam', 'Hijrah ke Habasyah'],
      genap: ['Peristiwa Isra’ Mi’raj Nabi Muhammad Saw.', 'Keadaan Masyarakat Yatsrib Sebelum Hijrah', 'Hijrah Nabi Muhammad Saw. ke Yatsrib (Madinah)'],
    },
    '5': {
      gasal: ['Upaya Nabi Muhammad Saw. Membina Masyarakat Madinah', 'Upaya Menjaga Perdamaian dengan Kaum Nonmuslim (Piagam Madinah)', 'Peristiwa Fathu Makkah'],
      genap: ['Peristiwa Akhir Hayat Rasulullah Saw.', 'Kisah Teladan Abu Bakar ash-Shiddiq dan Umar bin Khattab r.a.', 'Kisah Teladan Utsman bin Affan dan Ali bin Abi Thalib r.a.'],
    },
    '6': {
      gasal: ['Maulana Malik Ibrahim dan Sunan Ampel', 'Sunan Giri, Sunan Bonang, dan Sunan Drajat', 'Sunan Kalijaga'],
      genap: ['Sunan Muria, Sunan Kudus, dan Sunan Gunung Jati', 'Peran Walisongo dalam Mengembangkan Islam di Nusantara'],
    },
    '7': {
      gasal: ['Nabi Muhammad Saw. sebagai Rahmat bagi Seluruh Alam (Dakwah Makkah)', 'Strategi Dakwah Nabi Muhammad Saw. di Madinah'],
      genap: ['Prestasi Khulafaur Rasyidin dalam Mengembangkan Islam', 'Daulah Umayyah: Sejarah Berdiri dan Perkembangan Peradaban', 'Gaya Kepemimpinan Khalifah Umar bin Abdul Aziz'],
    },
    '8': {
      gasal: ['Sejarah Berdirinya Daulah Abbasiyah', 'Kejayaan Intelektual Ilmuwan dan Ulama Muslim Daulah Abbasiyah'],
      genap: ['Kemajuan Peradaban Islam Masa Daulah Ayyubiyah', 'Shalahuddin al-Ayyubi dan Ilmuwan Muslim Daulah Ayyubiyah', 'Perkembangan Islam Masa Daulah Mamluk'],
    },
    '9': {
      gasal: ['Sejarah Masuknya Islam di Nusantara', 'Kerajaan-Kerajaan Islam di Indonesia', 'Peran Pesantren dalam Dakwah Islam di Indonesia'],
      genap: ['Nilai-Nilai Islam dan Kearifan Lokal Nusantara', 'Keteladanan Walisongo dan Ulama Penyebar Islam di Indonesia'],
    },
    '10': {
      gasal: ['Peradaban Arab Pra-Islam dan Dakwah Nabi Muhammad Saw. di Makkah', 'Dakwah Nabi Muhammad Saw. di Madinah dan Fathu Makkah', 'Perkembangan Islam Masa Khulafaur Rasyidin'],
      genap: ['Perkembangan Peradaban Islam Masa Daulah Umayyah di Damaskus', 'Perkembangan Peradaban Islam Masa Daulah Umayyah di Andalusia'],
    },
    '11': {
      gasal: ['Perkembangan Peradaban Islam Masa Daulah Abbasiyah', 'Perkembangan Islam Masa Tiga Kerajaan Besar (Usmani, Mughal, Safawi)'],
      genap: ['Kemunduran Umat Islam dan Gerakan Pembaruan (Tajdid) Dunia Islam', 'Pengaruh Gerakan Pembaruan Islam di Indonesia'],
    },
    '12': {
      gasal: ['Proses Masuk dan Berkembangnya Islam di Indonesia', 'Peran Kerajaan-Kerajaan Islam di Nusantara', 'Peran Walisongo dan Ulama Nusantara'],
      genap: ['Perjuangan Organisasi Islam di Indonesia Sebelum dan Sesudah Kemerdekaan', 'Perkembangan Islam di Asia Tenggara, Afrika, Eropa, dan Amerika'],
    },
  },
};

export function detectBtuSubjectKey(mapel: string): BtuSubjectKey | null {
  const lower = mapel.toLowerCase();
  if (lower.includes('akidah') || lower.includes('aqidah')) return 'akidah';
  if (
    (lower.includes('qur') || lower.includes('quran')) &&
    (lower.includes('hadis') || lower.includes('hadits'))
  ) {
    return 'quran_hadis';
  }
  if (
    lower.includes('bahasa arab') ||
    lower.includes('b. arab') ||
    lower.includes('b arab')
  ) {
    return 'bahasa_arab';
  }
  if (lower.includes('fikih') || lower.includes('fiqih') || lower.includes('fikik')) {
    return 'fikih';
  }
  if (
    lower.includes('sejarah kebudayaan islam') ||
    lower.includes('(ski)') ||
    /\bski\b/.test(lower)
  ) {
    return 'ski';
  }
  return null;
}

export function isBtuAutoIntegrated(jenjang: Jenjang, mapel: string): boolean {
  const madrasah = jenjang === 'MI' || jenjang === 'MTs' || jenjang === 'MA';
  if (!madrasah) return false;
  return detectBtuSubjectKey(mapel) !== null;
}

export interface BtuBookReference {
  isMadrasah: boolean;
  isAutoIntegrated: boolean;
  subjectKey: BtuSubjectKey | null;
  rootFolderUrl: string;
  subfolderUrl?: string;
  subfolderTitle?: string;
  pdfTitle?: string;
  pdfViewUrl?: string;
  pdfDownloadUrl?: string;
  babGasal: string[];
  babGenap: string[];
}

export function getBtuBookReference(
  jenjang: Jenjang,
  kelas: string,
  mapel: string,
): BtuBookReference {
  const madrasah = jenjang === 'MI' || jenjang === 'MTs' || jenjang === 'MA';
  const subjectKey = detectBtuSubjectKey(mapel);

  if (!madrasah || !subjectKey) {
    return {
      isMadrasah: madrasah,
      isAutoIntegrated: false,
      subjectKey: null,
      rootFolderUrl: BTU_ROOT_FOLDER_URL,
      babGasal: [],
      babGenap: [],
    };
  }

  const sub = BTU_SUBFOLDERS[subjectKey];
  const pdf = BTU_PDF_FILES[subjectKey]?.[kelas];
  const chapters = BTU_CHAPTERS[subjectKey]?.[kelas];

  return {
    isMadrasah: true,
    isAutoIntegrated: true,
    subjectKey,
    rootFolderUrl: BTU_ROOT_FOLDER_URL,
    subfolderUrl: `https://drive.google.com/drive/folders/${sub.folderId}`,
    subfolderTitle: sub.folderTitle,
    pdfTitle: pdf?.title,
    pdfViewUrl: pdf ? `https://drive.google.com/file/d/${pdf.fileId}/view` : undefined,
    pdfDownloadUrl: pdf
      ? `https://drive.google.com/uc?export=download&id=${pdf.fileId}`
      : undefined,
    babGasal: chapters?.gasal ?? [],
    babGenap: chapters?.genap ?? [],
  };
}
