// خريطة المواقع ونطاق المسارات التعليمية المرتبطة.
export const courses = [
  {
    "id": "physics",
    "title": "الفيزياء",
    "subtitle": "فيزيا لاب",
    "kind": "lab",
    "icon": "∿",
    "color": "#8ff0ce",
    "count": "8 فصول",
    "detail": "محاكاة تفاعلية وتجارب قابلة للقياس.",
    "url": "https://12362aa.github.io/fizia-lab/",
    "featured": "افتح المعمل",
    "tags": [
      "كهرباء",
      "مغناطيسية",
      "فيزياء"
    ]
  },
  {
    "id": "chemistry",
    "title": "الكيمياء",
    "subtitle": "المعمل الكيميائي",
    "kind": "lab",
    "icon": "⚗",
    "color": "#ffcf66",
    "count": "5 أبواب",
    "detail": "تجارب الكيمياء والتحليل والاتزان.",
    "url": "https://12362aa.github.io/chemical-laboratory/",
    "featured": "افتح المعمل",
    "tags": [
      "تحليل",
      "اتزان",
      "عضوية",
      "كيمياء"
    ]
  },
  {
    "id": "biology",
    "title": "الأحياء والجيولوجيا",
    "subtitle": "المعمل البيولوجي الجيولوجي",
    "kind": "lab",
    "icon": "❋",
    "color": "#a4d680",
    "count": "7 فصول",
    "detail": "استكشف الأحياء والجيولوجيا بالمشاهدة.",
    "url": "https://12362aa.github.io/biological-geological-laboratory/",
    "featured": "افتح المعمل",
    "tags": [
      "خلية",
      "وراثة",
      "جيولوجيا",
      "أحياء"
    ]
  },
  {
    "id": "arabic",
    "title": "اللغة العربية",
    "subtitle": "مِداد",
    "kind": "study",
    "icon": "ع",
    "color": "#ff9e85",
    "count": "29 وحدة",
    "detail": "187 محورًا في اللغة والقراءة والشعر والنثر والبلاغة، مع تدريبات ومراجعات وكتابة موجّهة.",
    "url": "https://12362aa.github.io/midad-arabic-learning/",
    "featured": "افتح المسارات",
    "tags": [
      "نحو",
      "بلاغة",
      "أدب",
      "عربي",
      "قراءة",
      "شعر",
      "نثر"
    ]
  },
  {
    "id": "english",
    "title": "اللغة الإنجليزية",
    "subtitle": "Pace English",
    "kind": "study",
    "icon": "Aa",
    "color": "#bba7ff",
    "count": "12 وحدة · 60 حصة",
    "detail": "منهج الثانوية بشرح عربي، و12 فصل رواية و4 مراجعات، مع مسار تأسيس مستقل.",
    "url": "https://12362aa.github.io/pace-english/",
    "featured": "افتح الدروس",
    "tags": [
      "English",
      "لغة",
      "استماع",
      "إنجليزي",
      "انجليزي",
      "رواية",
      "تأسيس"
    ]
  }
];

export const reviewItems = [
  {
    "id": "p-ohm",
    "courseId": "physics",
    "title": "قانون أوم",
    "question": "إذا كان فرق الجهد ثابتًا، كيف تتغير شدة التيار عند مضاعفة المقاومة؟",
    "answer": "تقل شدة التيار إلى النصف؛ لأن I = V/R عند ثبات V.",
    "link": "#",
    "linkLabel": "افتح معمل الفيزياء"
  },
  {
    "id": "p-series",
    "courseId": "physics",
    "title": "المقاومات على التوالي",
    "question": "ما العلاقة بين المقاومة المكافئة ومقادير المقاومات الموصلة على التوالي؟",
    "answer": "المقاومة المكافئة تساوي مجموع المقاومات: Rₘ = R₁ + R₂ + …",
    "link": "#",
    "linkLabel": "افتح معمل الفيزياء"
  },
  {
    "id": "p-lenz",
    "courseId": "physics",
    "title": "قاعدة لنز",
    "question": "ما اتجاه التيار الحثي بالنسبة إلى التغير الذي أنشأه؟",
    "answer": "اتجاهه يجعل أثره يعارض التغير في الفيض المغناطيسي المسبب له.",
    "link": "#",
    "linkLabel": "افتح معمل الفيزياء"
  },
  {
    "id": "c-equilibrium",
    "courseId": "chemistry",
    "title": "الاتزان الكيميائي",
    "question": "ماذا يحدث للاتزان عند زيادة تركيز أحد المتفاعلات؟",
    "answer": "ينزاح موضع الاتزان في الاتجاه الذي يستهلك الزيادة، وفق مبدأ لوشاتيليه.",
    "link": "#",
    "linkLabel": "افتح المعمل الكيميائي"
  },
  {
    "id": "c-redox",
    "courseId": "chemistry",
    "title": "الأكسدة والاختزال",
    "question": "ماذا تعني أكسدة مادة في تفاعلات الأكسدة والاختزال؟",
    "answer": "تعني فقدها للإلكترونات، ويصاحب ذلك ارتفاع عدد التأكسد.",
    "link": "#",
    "linkLabel": "افتح المعمل الكيميائي"
  },
  {
    "id": "c-organic",
    "courseId": "chemistry",
    "title": "المجموعة الوظيفية",
    "question": "ما فائدة تحديد المجموعة الوظيفية في مركب عضوي؟",
    "answer": "تساعد على تصنيف المركب وتوقع خواصه الكيميائية وتفاعلاته المميزة.",
    "link": "#",
    "linkLabel": "افتح المعمل الكيميائي"
  },
  {
    "id": "b-mitosis",
    "courseId": "biology",
    "title": "الانقسام المتساوي",
    "question": "ما النتيجة العامة لانقسام خلية جسدية انقسامًا متساويًا؟",
    "answer": "خليتان بنتان لهما عدد الكروموسومات نفسه الموجود في الخلية الأم.",
    "link": "#",
    "linkLabel": "افتح معمل الأحياء"
  },
  {
    "id": "b-dna",
    "courseId": "biology",
    "title": "المادة الوراثية",
    "question": "ما الدور الأساسي لتتابع القواعد في DNA؟",
    "answer": "يحمل المعلومات الوراثية التي تسهم في تحديد بناء البروتينات والصفات.",
    "link": "#",
    "linkLabel": "افتح معمل الأحياء"
  },
  {
    "id": "b-rock",
    "courseId": "biology",
    "title": "الصخور الرسوبية",
    "question": "كيف تتكون الصخور الرسوبية الفتاتية بوجه عام؟",
    "answer": "من تراكم فتات صخور سابقة ثم تماسكه وتلاحمه خلال زمن جيولوجي.",
    "link": "#",
    "linkLabel": "افتح معمل الجيولوجيا"
  },
  {
    "id": "a-metaphor",
    "courseId": "arabic",
    "title": "التشبيه والاستعارة",
    "question": "ما العلامة الأساسية التي تميز الاستعارة عن التشبيه التام؟",
    "answer": "الاستعارة تقوم على التشبيه مع حذف أحد طرفيه، بينما يصرح التشبيه بطرفيه عادةً.",
    "link": "#",
    "linkLabel": "افتح مِداد"
  },
  {
    "id": "a-grammar",
    "courseId": "arabic",
    "title": "العلاقة الإعرابية",
    "question": "كيف تحدد وظيفة كلمة في جملة عربية؟",
    "answer": "ابدأ بضبط بنية الجملة، ثم حدّد العامل والعلاقة بين الكلمة وما تتصل به.",
    "link": "#",
    "linkLabel": "افتح مِداد"
  },
  {
    "id": "a-reading",
    "courseId": "arabic",
    "title": "الفكرة الرئيسة",
    "question": "ما الفرق بين الفكرة الرئيسة والتفصيل في فقرة؟",
    "answer": "الفكرة الرئيسة تجمع معنى الفقرة، أما التفصيل فيدعمها بمثال أو دليل أو شرح.",
    "link": "#",
    "linkLabel": "افتح مِداد"
  },
  {
    "id": "e-present",
    "courseId": "english",
    "title": "Present simple",
    "question": "Complete: She ___ to school every day. (go)",
    "answer": "She goes to school every day. With he/she/it, add -s or -es in the present simple.",
    "link": "#",
    "linkLabel": "افتح Pace English"
  },
  {
    "id": "e-past",
    "courseId": "english",
    "title": "Past simple",
    "question": "Complete: We ___ the museum yesterday. (visit)",
    "answer": "We visited the museum yesterday. Regular verbs usually take -ed in the past simple.",
    "link": "#",
    "linkLabel": "افتح Pace English"
  },
  {
    "id": "e-listening",
    "courseId": "english",
    "title": "استراتيجية الاستماع",
    "question": "في الاستماع الأول، ما الذي يساعدك أكثر من ترجمة كل كلمة؟",
    "answer": "التقاط الموضوع والكلمات المفتاحية والعلاقة بين الأفكار؛ ثم الاستماع مرة ثانية للتفاصيل.",
    "link": "#",
    "linkLabel": "افتح Pace English"
  }
];

export const courseById = (id) => courses.find((course) => course.id === id);
