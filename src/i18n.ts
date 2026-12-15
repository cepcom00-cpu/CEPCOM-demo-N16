import type { Lang, OpportunityCategory } from './types.ts';

export const REGISTRATION_URL =
  'https://tokotoko10210w.github.io/cnbdb/?fbclid=IwZXh0bgNhZW0CMTEAcGRvZgNzcnRjBmFwcF9pZA80Mzc2MjYzMTY5NzM3ODgAAR-hZqQ9D3CpO0eWoqRA7AkgaK8Dg9ZGdNd5_yWBPIyLevVtcOxz2iLNRRhkDw_aem_YNQbs21dKnoCW36p_9QBwA';

export const CATEGORY_LIST: Array<{
  id: OpportunityCategory;
  labelKa: string;
  labelEn: string;
  accent: 'pink' | 'blue';
}> = [
  { id: 'exchange', labelKa: 'გაცვლითი პროგრამები', labelEn: 'Exchange Programs', accent: 'blue' },
  { id: 'universities', labelKa: 'უნივერსიტეტები და ღია კარი', labelEn: 'Universities & Open Days', accent: 'pink' },
  { id: 'coding', labelKa: 'კოდირება და IT', labelEn: 'Coding & Tech', accent: 'blue' },
  { id: 'design', labelKa: 'დიზაინი', labelEn: 'Design', accent: 'pink' },
  { id: 'art', labelKa: 'ხელოვნება', labelEn: 'Art', accent: 'pink' },
  { id: 'law', labelKa: 'სამართალი', labelEn: 'Law', accent: 'blue' },
  { id: 'math_science', labelKa: 'მათემატიკა / მეცნიერება', labelEn: 'Math & Science', accent: 'blue' },
  { id: 'literature', labelKa: 'ლიტერატურა', labelEn: 'Literature', accent: 'pink' },
  { id: 'competitions', labelKa: 'კონკურსები', labelEn: 'Competitions', accent: 'pink' },
  { id: 'volunteering', labelKa: 'მოხალისეობა', labelEn: 'Volunteering', accent: 'blue' },
  { id: 'environment', labelKa: 'გარემო და ეკოლოგია', labelEn: 'Environment', accent: 'blue' },
  { id: 'projects', labelKa: 'პროექტები', labelEn: 'Projects', accent: 'pink' },
  { id: 'other', labelKa: 'სხვა', labelEn: 'Other', accent: 'blue' },
];

export const PORTFOLIO_30_QUESTIONS: Array<{
  id: number;
  groupKa: string;
  groupEn: string;
  questionKa: string;
  questionEn: string;
}> = [
  {
    id: 1,
    groupKa: 'ძირითადი ღირებულება და პროცესი',
    groupEn: 'Core Value & Process',
    questionKa: '1. უჭერს თუ არა შენი პროექტი/პორტფოლიო მხარს რეალურ პროცესს ან პრობლემის გადაჭრას და რამდენად ქმნის ღირებულებას?',
    questionEn: '1. Does your project/portfolio support a core real-world process or capability, and to what extent does it bring value?',
  },
  {
    id: 2,
    groupKa: 'ძირითადი ღირებულება და პროცესი',
    groupEn: 'Core Value & Process',
    questionKa: '2. როგორ გეხმარება ეს ნამუშევარი კონკურენტული უპირატესობის მოპოვებაში?',
    questionEn: '2. How does this work help you gain a competitive advantage?',
  },
  {
    id: 3,
    groupKa: 'ძირითადი ღირებულება და პროცესი',
    groupEn: 'Core Value & Process',
    questionKa: '3. რა შედეგი ან რისკი მოჰყვებოდა შენი გადაწყვეტის გარეშე დარჩენას (საიმედოობა და გავლენა)?',
    questionEn: '3. How serious would the impact or failure be without your solution (confidentiality, availability, integrity)?',
  },
  {
    id: 4,
    groupKa: 'ძირითადი ღირებულება და პროცესი',
    groupEn: 'Core Value & Process',
    questionKa: '4. რამდენად დიდი ღირებულება მოაქვს შენს ნამუშევარს მთავარი მომხმარებლებისთვის ან დამკვეთისთვის?',
    questionEn: '4. How much value does your work bring to the key users or target audience?',
  },
  {
    id: 5,
    groupKa: 'ძირითადი ღირებულება და პროცესი',
    groupEn: 'Core Value & Process',
    questionKa: '5. რამდენად წარმატებით პასუხობს შენი პორტფოლიო დასახულ მიზნებსა და კარიერულ მოთხოვნებს?',
    questionEn: '5. How successful is your portfolio in realizing your goals and target role requirements?',
  },
  {
    id: 6,
    groupKa: 'ადაპტაცია და გამოყენებადობა',
    groupEn: 'Adaptability & Usability',
    questionKa: '6. რამდენად ადაპტირებადია შენი პროექტები ახალ მოთხოვნებსა და უკუკავშირზე?',
    questionEn: '6. How would you evaluate your adaptability to feedback and change requests?',
  },
  {
    id: 7,
    groupKa: 'ადაპტაცია და გამოყენებადობა',
    groupEn: 'Adaptability & Usability',
    questionKa: '7. რა ცოდნა და გამოცდილებაა საჭირო შენი ნამუშევრის გასაგებად ან გამოსაყენებლად?',
    questionEn: '7. How intuitive is your work regarding the knowledge needed to understand or use it?',
  },
  {
    id: 8,
    groupKa: 'ადაპტაცია და გამოყენებადობა',
    groupEn: 'Adaptability & Usability',
    questionKa: '8. როგორ შეაფასებდი შენი პორტფოლიოს სტრუქტურას, წაკითხვადობასა და ვიზუალურ ხელმისაწვდომობას?',
    questionEn: '8. How would you rate the usability, readability, and accessibility of your portfolio?',
  },
  {
    id: 9,
    groupKa: 'მონაცემები, მტკიცებულება და ინტეგრაცია',
    groupEn: 'Evidence & Integration',
    questionKa: '9. რამდენად სანდო და დადასტურებულია შენი მიღწევების მონაცემები (სერტიფიკატები, შედეგები)?',
    questionEn: '9. How trustworthy, verifiable, and complete is your supporting evidence (certificates, metrics)?',
  },
  {
    id: 10,
    groupKa: 'მონაცემები, მტკიცებულება და ინტეგრაცია',
    groupEn: 'Evidence & Integration',
    questionKa: '10. როგორ უკავშირდება ერთმანეთს შენი სხვადასხვა გამოცდილება და უნარები ერთიან პროფილში?',
    questionEn: '10. How well do your projects and experiences integrate across different functional areas?',
  },
  {
    id: 11,
    groupKa: 'მონაცემები, მტკიცებულება და ინტეგრაცია',
    groupEn: 'Evidence & Integration',
    questionKa: '11. რამდენად ხშირად იცვლება შენი სფეროს პროცესები და როგორ ეწევი ამ ცვლილებებს?',
    questionEn: '11. How often do processes change in your field and how do you keep up?',
  },
  {
    id: 12,
    groupKa: 'სტრატეგიული მნიშვნელობა',
    groupEn: 'Strategic Value',
    questionKa: '12. რამდენად სტრატეგიულია შენი მთავარი ქეისები შენი მომავალი კარიერისთვის?',
    questionEn: '12. How important are your featured projects for your long-term career strategy?',
  },
  {
    id: 13,
    groupKa: 'სტრატეგიული მნიშვნელობა',
    groupEn: 'Strategic Value',
    questionKa: '13. გაქვს თუ არა საკმარისი განმარტება/დოკუმენტაცია (პრობლემა -> პროცესი -> შედეგი) თითოეულ პროექტზე?',
    questionEn: '13. Is clear documentation or process walkthrough provided for reviewers?',
  },
  {
    id: 14,
    groupKa: 'სტრატეგიული მნიშვნელობა',
    groupEn: 'Strategic Value',
    questionKa: '14. არის თუ არა შენი პროექტები დამოკიდებული გარე ხელსაწყოებზე ან გუნდურ წვლილზე?',
    questionEn: '14. How do your projects depend on or interact with other tools or team outputs?',
  },
  {
    id: 15,
    groupKa: 'სტრატეგიული მნიშვნელობა',
    groupEn: 'Strategic Value',
    questionKa: '15. რა რესურსი, დრო და ძალისხმევა დაიხარჯა ამ შედეგის მისაღებად?',
    questionEn: '15. What time, cost, and resources were invested to achieve and maintain these results?',
  },
  {
    id: 16,
    groupKa: 'თანამშრომლობა და ეფექტურობა',
    groupEn: 'Collaboration & Efficiency',
    questionKa: '16. როგორ თანამშრომლობდი მენტორებთან, გუნდელებთან ან დამკვეთებთან პროექტის მართვისას?',
    questionEn: '16. How did different stakeholders (mentors, teammates, clients) interact with your work?',
  },
  {
    id: 17,
    groupKa: 'თანამშრომლობა და ეფექტურობა',
    groupEn: 'Collaboration & Efficiency',
    questionKa: '17. რამდენად ეფექტურად აერთიანებ მონაცემებსა და სამუშაო პროცესებს შენს ნამუშევრებში?',
    questionEn: '17. How efficiently do your projects integrate workflows, tools, and clean interfaces?',
  },
  {
    id: 18,
    groupKa: 'უსაფრთხოება, ეთიკა და გამძლეობა',
    groupEn: 'Security, Ethics & Resilience',
    questionKa: '18. როგორ იცავ მონაცემთა კონფიდენციალურობასა და ეთიკურ სტანდარტებს შენს პროექტებში?',
    questionEn: '18. How effectively do you protect privacy, security, and ethical standards in your work?',
  },
  {
    id: 19,
    groupKa: 'უსაფრთხოება, ეთიკა და გამძლეობა',
    groupEn: 'Security, Ethics & Resilience',
    questionKa: '19. გაქვს თუ არა სარეზერვო გეგმა და შეცდომების გამოსწორების მექანიზმი?',
    questionEn: '19. Are quality checks and recovery steps in place to protect integrity?',
  },
  {
    id: 20,
    groupKa: 'უსაფრთხოება, ეთიკა და გამძლეობა',
    groupEn: 'Security, Ethics & Resilience',
    questionKa: '20. რამდენად მდგრადი ხარ და რამდენად გამართულად მუშაობს შენი პროექტი სტრესულ ან რთულ პირობებში?',
    questionEn: '20. How resilient is your work under tight deadlines or high-volume stress?',
  },
  {
    id: 21,
    groupKa: 'უნიკალურობა და ტექნოლოგიები',
    groupEn: 'Uniqueness & Tech Stack',
    questionKa: '21. არის თუ არა შენს პორტფოლიოში განმეორებადი პროექტები და რა გამოარჩევს მას სხვებისგან?',
    questionEn: '21. Is there overlap among your samples, and what makes your approach uniquely valuable?',
  },
  {
    id: 22,
    groupKa: 'უნიკალურობა და ტექნოლოგიები',
    groupEn: 'Uniqueness & Tech Stack',
    questionKa: '22. ხომ არ იყენებ მოძველებულ მეთოდებს ან ტექნოლოგიებს თანამედროვე სტანდარტების ნაცვლად?',
    questionEn: '22. Does any part of your toolkit rely on obsolete methods instead of modern practices?',
  },
  {
    id: 23,
    groupKa: 'უნიკალურობა და ტექნოლოგიები',
    groupEn: 'Uniqueness & Tech Stack',
    questionKa: '23. რა განმეორებადი სირთულეები ან შეზღუდვები გხვდება პროექტების განვითარებისას?',
    questionEn: '23. Are there recurring operational issues or bottlenecks in your workflow?',
  },
  {
    id: 24,
    groupKa: 'უნიკალურობა და ტექნოლოგიები',
    groupEn: 'Uniqueness & Tech Stack',
    questionKa: '24. როგორ მოქმედებს ერთი უნარის ან პროექტის განახლება შენს სხვა ნამუშევრებზე?',
    questionEn: '24. How do upgrades in one project or skill influence your other work?',
  },
  {
    id: 25,
    groupKa: 'მასშტაბი, სტანდარტები და ეტაპი',
    groupEn: 'Scale, Standards & Lifecycle',
    questionKa: '25. რამდენად ხელმისაწვდომია შენი პორტფოლიო ონლაინ (Cloud / GitHub / Web)?',
    questionEn: '25. Is your work accessible online via modern cloud or web platforms?',
  },
  {
    id: 26,
    groupKa: 'მასშტაბი, სტანდარტები და ეტაპი',
    groupEn: 'Scale, Standards & Lifecycle',
    questionKa: '26. რა მოცულობის მონაცემებთან, არქივთან და მასალებთან გიწევს მუშაობა (3–10 რჩეული ნამუშევარი)?',
    questionEn: '26. How well curated is your portfolio scope (aiming for 3–10 strong pieces, not a dump)?',
  },
  {
    id: 27,
    groupKa: 'მასშტაბი, სტანდარტები და ეტაპი',
    groupEn: 'Scale, Standards & Lifecycle',
    questionKa: '27. რამდენად შეესაბამება შენი ნამუშევარი თანამედროვე არქიტექტურულ, დიზაინ ან აკადემიურ სტანდარტებს?',
    questionEn: '27. How compliant is your work with accepted industry standards and best practices?',
  },
  {
    id: 28,
    groupKa: 'მასშტაბი, სტანდარტები და ეტაპი',
    groupEn: 'Scale, Standards & Lifecycle',
    questionKa: '28. რამდენად სწრაფად შეგიძლია პორტფოლიოს მორგება ახალ ვაკანსიაზე ან სტიპენდიაზე?',
    questionEn: '28. How easily can you tailor your portfolio to new opportunities or requirements?',
  },
  {
    id: 29,
    groupKa: 'მასშტაბი, სტანდარტები და ეტაპი',
    groupEn: 'Scale, Standards & Lifecycle',
    questionKa: '29. რა სპეციფიკური ტექნიკური ან შემოქმედებითი უნარები გაძლიერებს შენს სფეროში?',
    questionEn: '29. What specialized skills differentiate your execution and maintenance?',
  },
  {
    id: 30,
    groupKa: 'მასშტაბი, სტანდარტები და ეტაპი',
    groupEn: 'Scale, Standards & Lifecycle',
    questionKa: '30. კარიერული განვითარების რა ეტაპზე ხარ ახლა (დამწყები, მზარდი, ჩამოყალიბებული) და რა არის შემდეგი ნაბიჯი?',
    questionEn: '30. What is your current lifecycle stage (starting, growing, mature) and next milestone?',
  },
];

export const TEXTS: Record<
  Lang,
  {
    brand: string;
    navDiscover: string;
    navSaved: string;
    navArchive: string;
    navPortfolio: string;
    navPlans: string;
    landingNavAbout: string;
    landingNavFeatures: string;
    landingNavPlans: string;
    landingRegisterBtn: string;
    landingAlreadyRegistered: string;
    heroKicker: string;
    heroTitle: string;
    heroSubtitle: string;
    heroCtaPrimary: string;
    heroCtaSecondary: string;
    aboutTitle: string;
    aboutDesc: string;
    featuresTitle: string;
    plansTitle: string;
    plansSubtitle: string;
    freePlanName: string;
    freePlanAudience: string;
    freePlanPrice: string;
    premiumPlanName: string;
    premiumPlanAudience: string;
    premiumPlanPrice: string;
    searchPlaceholder: string;
    searchBtn: string;
    aiRenewBtn: string;
    aiRenewing: string;
    addUrlPlaceholder: string;
    addUrlBtn: string;
    filtersTitle: string;
    allCategories: string;
    deadlineFilterTitle: string;
    deadlineAll: string;
    deadlineWeek: string;
    sourceFilterTitle: string;
    allSources: string;
    autoCleanupNote: string;
    filteredResultsTitle: string;
    unfilteredSectionTitle: string;
    unfilteredSectionDesc: string;
    deadlineLabel: string;
    daysLeft: string;
    expiresToday: string;
    visitSite: string;
    savePost: string;
    savedPost: string;
    noResults: string;
    savedPageTitle: string;
    savedPageDesc: string;
    savedEmpty: string;
    archivePageTitle: string;
    archivePageDesc: string;
    archiveUploadBtn: string;
    archiveDropHint: string;
    archiveLimitReached: string;
    archiveEmpty: string;
    portfolioPageTitle: string;
    portfolioPageDesc: string;
    installApp: string;
    iosInstall: string;
    logout: string;
    deviceLangNotice: string;
  }
> = {
  ka: {
    brand: 'CEPCOM',
    navDiscover: 'აღმოაჩინე',
    navSaved: 'შენახული',
    navArchive: 'არქივი',
    navPortfolio: 'AI პორტფოლიო',
    navPlans: 'ვერსიები',
    landingNavAbout: 'ჩვენ შესახებ',
    landingNavFeatures: 'შესაძლებლობები',
    landingNavPlans: 'უფასო & პრემიუმ',
    landingRegisterBtn: 'რეგისტრაცია',
    landingAlreadyRegistered: 'უკვე დარეგისტრირებული ვარ',
    heroKicker: 'ახალგაზრდული შესაძლებლობების ერთიანი სივრცე საქართველოში',
    heroTitle: 'ყველა გაცვლითი პროგრამა, ღია კარის დღე, კონკურსი და შენი AI პორტფოლიო ერთ სივრცეში',
    heroSubtitle:
      'ჩვენი AI აგენტი ყოველდღიურად პოულობს აქტიურ შესაძლებლობებს სოციალური ქსელებიდან და უნივერსიტეტების თუ კომპანიების ოფიციალური საიტებიდან, წერს მკაფიო აღწერას და ავტომატურად შლის ვადაგასულ პოსტებს.',
    heroCtaPrimary: 'დარეგისტრირდი და შედი პლატფორმაზე',
    heroCtaSecondary: 'როგორ მუშაობს?',
    aboutTitle: 'რატომ CEPCOM?',
    aboutDesc:
      'ახალგაზრდები ხშირად კარგავენ გაცვლით პროგრამებს, სტიპენდიებს, კონკურსებსა და უნივერსიტეტების ღია კარის დღეებს გაფანტული პოსტების გამო. ჩვენ ვაერთიანებთ ყველა წყაროს ერთ ცოცხალ ლენტში — მხოლოდ აქტიური ვადებით.',
    featuresTitle: 'რას გთავაზობს უფასო ვერსია',
    plansTitle: 'აირჩიე შენი ვერსია',
    plansSubtitle: 'უფასო ვერსია გაძლევს სრულ წვდომას ძირითად პლატფორმაზე, ხოლო პრემიუმი ამატებს გაფართოებულ შესაძლებლობებს.',
    freePlanName: 'უფასო ვერსია',
    freePlanAudience: 'სკოლის მოსწავლეებისა და სტუდენტებისთვის',
    freePlanPrice: '0 ₾ / თვე',
    premiumPlanName: 'პრემიუმ ვერსია',
    premiumPlanAudience: 'აქტიური აპლიკანტებისა და კარიერული ზრდისთვის',
    premiumPlanPrice: '19 ₾ / თვე',
    searchPlaceholder: 'ჰკითხე AI-ს: მაგ. Erasmus+ გაცვლითი, თსუ ღია კარი, კოდირების ჰაკათონი...',
    searchBtn: 'AI ძიება',
    aiRenewBtn: 'AI განახლება',
    aiRenewing: 'AI აახლებს...',
    addUrlPlaceholder: 'ჩასვი საიტის ან სოც. ქსელის ლინკი AI-სთვის დასამატებლად...',
    addUrlBtn: 'ლინკის დამატება',
    filtersTitle: 'კატეგორიები',
    allCategories: 'ყველა',
    deadlineFilterTitle: 'ვადის გასვლა',
    deadlineAll: 'ყველა აქტიური',
    deadlineWeek: '7 დღეში იწურება',
    sourceFilterTitle: 'წყარო',
    allSources: 'ყველა წყარო',
    autoCleanupNote: 'AI ავტომატურად შლის ვადაგასულ პოსტებს',
    filteredResultsTitle: 'არჩეული ფილტრის შედეგები',
    unfilteredSectionTitle: 'ყველა შესაძლებლობა ფილტრის გარეშე',
    unfilteredSectionDesc: 'Instagram-ის სტილის ცოცხალი ლენტი — ყველა აქტიური პოსტი ერთად, ვადის გასვლამდე.',
    deadlineLabel: 'ვადის გასვლა',
    daysLeft: 'დღე დარჩა',
    expiresToday: 'დღეს იწურება',
    visitSite: 'საიტზე გადასვლა',
    savePost: 'შენახვა',
    savedPost: 'შენახულია',
    noResults: 'ამ ფილტრით აქტიური შესაძლებლობა ვერ მოიძებნა — სცადე AI ძიება.',
    savedPageTitle: 'შენახული შესაძლებლობები',
    savedPageDesc: 'შენ მიერ მონიშნული პოსტები სწრაფი დაბრუნებისთვის. ვადაგასული პოსტები ავტომატურად იშლება.',
    savedEmpty: 'ჯერ არცერთი პოსტი არ შეგინახავს. გადადი ლენტში და მონიშნე საინტერესო შესაძლებლობები.',
    archivePageTitle: 'სერტიფიკატების და მტკიცებულებების არქივი',
    archivePageDesc: 'ატვირთე 50-მდე ფოტო (სერტიფიკატები, დიპლომები, პროექტის კადრები) შენი მომავალი პორტფოლიოსთვის.',
    archiveUploadBtn: 'ფოტოების ატვირთვა',
    archiveDropHint: 'ჩააგდე სურათები აქ ან აირჩიე მოწყობილობიდან (PNG, JPG, WEBP)',
    archiveLimitReached: 'მაქსიმალური ლიმიტი (50 ფოტო) შევსებულია.',
    archiveEmpty: 'არქივი ცარიელია. ატვირთე შენი პირველი სერტიფიკატი ან პროექტის ფოტო.',
    portfolioPageTitle: 'AI პორტფოლიო და CV ასისტენტი',
    portfolioPageDesc: 'შექმენი პროფესიული პორტფოლიო (3–10 რჩეული ნამუშევარი, მინი ქეისები, უნარები, არქივის მტკიცებულებები) და 30-კითხვიანი აუდიტი.',
    installApp: 'აპის დაყენება',
    iosInstall: 'დაყენება iPhone-ზე',
    logout: 'გასვლა',
    deviceLangNotice: 'მოწყობილობის ენა',
  },
  en: {
    brand: 'CEPCOM',
    navDiscover: 'Discover',
    navSaved: 'Saved',
    navArchive: 'Archive',
    navPortfolio: 'AI Portfolio',
    navPlans: 'Plans',
    landingNavAbout: 'About',
    landingNavFeatures: 'Features',
    landingNavPlans: 'Free & Premium',
    landingRegisterBtn: 'Register',
    landingAlreadyRegistered: 'I am already registered',
    heroKicker: 'Youth Opportunities Hub in Georgia & Beyond',
    heroTitle: 'Exchange Programs, University Open Days, Contests & Your AI Portfolio in One Place',
    heroSubtitle:
      'Our AI agent discovers active opportunities from social media and official company or university websites, writes clear descriptions, attaches source links, and automatically removes expired deadlines.',
    heroCtaPrimary: 'Register & Enter Platform',
    heroCtaSecondary: 'How it works',
    aboutTitle: 'Why CEPCOM?',
    aboutDesc:
      'Young people often miss exchange programs, grants, contests, and university open door days scattered across social feeds. We unify every source into one live stream with verified, non-expired deadlines.',
    featuresTitle: 'Included in the Free Version',
    plansTitle: 'Choose Your Plan',
    plansSubtitle: 'The Free plan unlocks the complete core platform, while Premium adds advanced career automation.',
    freePlanName: 'Free Version',
    freePlanAudience: 'For school & university students',
    freePlanPrice: '0 GEL / mo',
    premiumPlanName: 'Premium Version',
    premiumPlanAudience: 'For active applicants & deep career tailoring',
    premiumPlanPrice: '19 GEL / mo',
    searchPlaceholder: 'Ask AI: e.g. Erasmus+ exchange, TSU open day, coding hackathon...',
    searchBtn: 'AI Search',
    aiRenewBtn: 'AI Renew Feed',
    aiRenewing: 'Renewing...',
    addUrlPlaceholder: 'Paste a website or social post link for AI to parse...',
    addUrlBtn: 'Add Link',
    filtersTitle: 'Categories',
    allCategories: 'All',
    deadlineFilterTitle: 'Deadline',
    deadlineAll: 'All Active',
    deadlineWeek: 'Expiring in 7 days',
    sourceFilterTitle: 'Source',
    allSources: 'All Sources',
    autoCleanupNote: 'AI automatically deletes expired deadlines',
    filteredResultsTitle: 'Filtered Results',
    unfilteredSectionTitle: 'All Opportunities (Unfiltered Feed)',
    unfilteredSectionDesc: 'Instagram-style visual stream — every active opportunity with verified deadlines.',
    deadlineLabel: 'Deadline',
    daysLeft: 'days left',
    expiresToday: 'Expires today',
    visitSite: 'Visit Site',
    savePost: 'Save',
    savedPost: 'Saved',
    noResults: 'No active opportunities match this filter — try AI Search.',
    savedPageTitle: 'Saved Opportunities',
    savedPageDesc: 'Posts you bookmarked so you never miss a deadline. Expired items are automatically removed.',
    savedEmpty: 'No saved posts yet. Browse the feed and bookmark opportunities you like.',
    archivePageTitle: 'Certificates & Evidence Archive',
    archivePageDesc: 'Upload up to 50 photos of certificates, diplomas, and project evidence for your portfolio.',
    archiveUploadBtn: 'Upload Photos',
    archiveDropHint: 'Drop images here or choose from your device (PNG, JPG, WEBP)',
    archiveLimitReached: 'Maximum limit of 50 photos reached.',
    archiveEmpty: 'Your archive is empty. Upload your first certificate or project photo.',
    portfolioPageTitle: 'AI Portfolio & CV Studio',
    portfolioPageDesc: 'Build a standout portfolio (3–10 curated pieces, mini case studies, skills, archive proof) with the 30-point audit.',
    installApp: 'Install App',
    iosInstall: 'Install on iOS',
    logout: 'Sign Out',
    deviceLangNotice: 'Device language',
  },
};
