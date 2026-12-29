"use strict";

(() => {
  const languages = ["en", "he", "ru"];
  const key = "ezapps.language";
  const url = new URL(location.href);
  const explicit = url.searchParams.get("lang");
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Storage may be disabled. */ }
  let language = languages.includes(explicit) ? explicit : languages.includes(saved) ? saved : "en";
  const pick = (en, he, ru) => ({en, he, ru})[language];
  const updates = [];
  // Text segments separated by | surround existing links, line breaks or spans.
  // Keep the actual nodes, download attributes, listeners and URLs intact.
  function bind(selector, he, ru, attr) {
    for (const node of document.querySelectorAll(selector)) {
      const children = [...node.children];
      const original = attr ? node.getAttribute(attr) : [...node.childNodes];
      updates.push(() => {
        if (attr) {
          node.setAttribute(attr, pick(original, he, ru));
        } else if (language === "en") {
          node.replaceChildren(...original);
        } else {
          const parts = pick("", he, ru).split("|");
          node.replaceChildren(parts[0]);
          children.forEach((child, i) => node.append(child, parts[i + 1] || ""));
        }
      });
    }
  }
  const legal = document.querySelector(".legal");
  const repo = document.querySelector("[data-repo-language]");
  if (repo) {
    const panel = document.createElement("div");
    panel.className = "languages";
    panel.dir = "ltr";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "Language");
    for (const [i, lang] of languages.entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.lang = button.lang = lang;
      button.textContent = ["English", "עברית", "Русский"][i];
      panel.append(button);
    }
    document.body.prepend(panel);
    bind("#intro p:first-child", "יישומי Android לטלפון ולשעון Wear OS.||מספר היישומים בקטלוג הוא |. לצירוף הקטלוג ליישום F-Droid השתמשו בקישור הבא.", "Приложения для телефона Android и часов Wear OS.||Количество приложений в каталоге — |. Чтобы добавить каталог в F-Droid, используйте ссылку ниже.");
    bind("#intro p:last-child", "טביעת האצבע של מפתח החתימה לאימות ידני (SHA-256)", "Отпечаток ключа подписи для ручной проверки (SHA-256)");
  } else if (legal) {
    bind("title", "פרטיות ורישיונות · EZ Apps", "Конфиденциальность и лицензии · EZ Apps");
    bind('meta[name="description"]', "מידע על פרטיות, רישיונות והתקנת יישומי EZ Apps.", "Конфиденциальность, лицензии и установка приложений EZ Apps.", "content");
    bind(".skip-link", "דילוג לתוכן", "Перейти к содержанию");
    bind("header > a:not(.brand)", "חזרה לקטלוג", "К каталогу");
    bind(".legal h1", "פרטיות ורישיונות", "Конфиденциальность и лицензии");
    bind(".legal h2:nth-of-type(1)", "הקטלוג", "Каталог");
    bind(".legal h2:nth-of-type(2)", "היישומים", "Приложения");
    bind(".legal h2:nth-of-type(3)", "רישיונות וקוד מקור", "Лицензии и исходный код");
    bind(".legal h2:last-of-type", "עדכונים ותאימות", "Обновления и совместимость");
    const paragraph = (i, he, ru) => bind(".legal > p:nth-of-type(" + i + ")", he, ru);
    paragraph(1, "אפשר לעיין בקטלוג ולהוריד קובצי APK ללא חשבון.", "Для просмотра каталога и загрузки APK не нужен аккаунт.");
    paragraph(2, "אין באתר סקריפטים לפרסום, עוגיות, חשבונות או טופסי קשר. החיפוש והסינון מתבצעים בדפדפן. בחירת שפה או פתיחת קישור בשפה מסוימת שומרת את ההעדפה באחסון המקומי בדפדפן. האתר מתארח ב־GitHub Pages. מידע על החיבור עשוי לעבור עיבוד כמתואר ב|. מידע על Myzel זמין ב|.", "На сайте нет рекламных скриптов, файлов cookie, аккаунтов и форм связи. Поиск и фильтры работают в браузере. При выборе языка или открытии ссылки с языком браузер запоминает выбор в локальном хранилище. Сайт размещён на GitHub Pages. Обработку данных подключения описывает |. О работе Myzel можно прочитать на |.");
    bind("#visit-notice h3", "מונה ביקורים", "Счётчик посещений");
    bind("#visit-notice p", "הקטלוג טוען תמונה מהשירות hits.sh בלי לשלוח את כתובת הדף המפנה. כל בקשה מוצלחת, כולל רענון, מתווספת למונה משותף לשתי כתובות האתר. המונה סופר טעינות של דף הקטלוג ולא מבקרים ייחודיים. למידע נוסף ראו את |.", "Каталог загружает изображение счётчика с hits.sh без передачи адреса исходной страницы. Каждый успешный запрос, включая обновление страницы, увеличивает общий счётчик для обоих адресов сайта. Он учитывает загрузки каталога, а не число уникальных посетителей. Подробнее см. |.");
    bind("#visit-notice a", "מדיניות הפרטיות של Hits", "политику конфиденциальности Hits");
    bind(".legal p:nth-of-type(2) a:first-child", "מדיניות הפרטיות של GitHub", "политика конфиденциальности GitHub");
    bind(".legal p:nth-of-type(2) a:last-child", "אתר הפרויקט", "странице проекта");
    paragraph(3, "לכל יישום הגדרות, הרשאות והודעות משלו. כדאי לעיין בהן לפני השימוש. EZ Translate שולח טקסט מסומן לספק הבינה המלאכותית שבחרתם. EZ Caller ID משתמש בחשבון WhatsApp המקושר לחיפוש פרופילים. EZ Floating Stocks מקבל נתוני שוק מספקים חיצוניים. יישומים מסוימים מציעים לשלוח לפי בקשתכם דוח אבחון לשירות Firebase של המפתח. אין לכלול בדוח סיסמאות או קודי אימות.", "Перед использованием приложения проверьте его настройки, разрешения и уведомления. EZ Translate отправляет выделенный текст выбранному поставщику ИИ. EZ Caller ID ищет профили через ваш аккаунт WhatsApp. EZ Floating Stocks получает рыночные данные от сторонних поставщиков. В некоторых приложениях по вашему запросу можно отправить диагностический отчёт в Firebase разработчика. Не включайте пароли и коды подтверждения.");
    paragraph(4, "לוחות השעון מכילים משאבים בלבד. EZ Watch Monitor שומר נתוני אבחון במכשיר. DevSwitch Wear בודק את שירות ניפוי הבאגים בשעון עצמו ואינו שירות ניתוח מקוון. דרישות המכשיר וההרשאות מפורטות בפרטי כל יישום.", "Циферблаты содержат только ресурсы. EZ Watch Monitor хранит данные диагностики локально. DevSwitch Wear проверяет службу отладки на самих часах и не ведёт интернет-аналитику. Требования к устройству и разрешениям указаны в описании приложения.");
    paragraph(5, "אלא אם צוין רישיון אחר בחבילה, הקוד המקורי של יישומי EZ הוא קנייני. הורדה ציבורית מתירה להתקין את היישום ולהשתמש בו בלי לשנות את רישיון קוד המקור או רכיבי צד שלישי. רישיונות והודעות של צדדים שלישיים נשמרים בקובצי APK.", "Если в пакете не указана другая лицензия, исходный код приложений EZ остаётся проприетарным. Публичная загрузка разрешает установку и использование приложения. Лицензии исходного кода и сторонних компонентов сохраняются. Сторонние лицензии и уведомления остаются в APK.");
    paragraph(6, "DevSwitch Wear מבוסס על | ומופץ ברישיון GPL-3.0-or-later. בכרטיס היישום יש קישור לארכיון המקור התואם, כולל הרישיון וקובצי הבנייה. |.", "DevSwitch Wear создан на основе | и распространяется по лицензии GPL-3.0-or-later. В карточке есть ссылка на соответствующий архив с лицензией и файлами сборки. |.");
    bind('[data-app-source="DevSwitchWear"]', "הורדת קוד המקור של DevSwitch Wear", "Скачать исходный код DevSwitch Wear");
    paragraph(7, "לפי בחירתכם EZ ScreenShot שומר תמונות וסרטונים בגלריה או באחסון הפרטי של היישום. האחסון מסתמך על הבידוד של Android ללא הצפנה נוספת. יש לייצא קבצים פרטיים לפני הסרה או ניקוי נתונים. אין צורך בחשבון, אין איסוף נתוני שימוש ואין העלאה אוטומטית של מדיה.", "EZ ScreenShot сохраняет фото и видео в галерее телефона или в личном хранилище приложения. Его защищает изоляция Android без дополнительного шифрования. Экспортируйте личные файлы перед удалением приложения или очисткой данных. Приложение не требует аккаунта, не собирает аналитику и не загружает файлы автоматически в сеть.");
    paragraph(8, "מבוסס על Secure Snap של Sazen Labs ברישיון GPL-3.0-only. |, כולל רישיון והוראות בנייה.", "На основе Secure Snap от Sazen Labs, лицензия GPL-3.0-only. | вместе с лицензией и инструкциями по сборке.");
    bind('[data-app-source="EZScreenShot"]', "הורדת קוד המקור של EZ ScreenShot", "Скачать исходный код EZ ScreenShot");
    paragraph(9, "EZ Apps Store הוא עיבוד של | המבוסס על F-Droid ומופץ ברישיון GPL-3.0-or-later. החנות מתחילה עם קטלוג EZ Apps הציבורי בלבד וכוללת את EZ Wear Store החתום לשעון. מהדורת השעון קוראת את הקטלוג החתום, מורידה יישומים ישירות, שומרת מטמון מקומי ומאפשרת גם התקנה מהטלפון. היא אינה שולחת רשימת יישומים מותקנים או נתוני שימוש. | או |. החנות מותקנת לצד Myzel המקורי בחתימה נפרדת. שתי החנויות והיישומים מתעדכנים דרך הקטלוג וזמינים גם בהורדה ישירה.", "EZ Apps Store — наша версия | на базе F-Droid под лицензией GPL-3.0-or-later. Изначально подключён только открытый каталог EZ Apps. В комплект входит подписанная версия EZ Wear Store для часов. Она читает подписанный каталог, загружает приложения напрямую, хранит кеш локально и поддерживает установку с телефона. Список установленных приложений и аналитика не передаются. Можно | или |. Магазин устанавливается рядом с оригинальным Myzel и имеет отдельную подпись. Оба магазина и приложения можно обновлять через каталог или загружать напрямую.");
    bind(".legal p:nth-of-type(9) a:first-child", "Myzel מאת needanapp.de", "Myzel от needanapp.de");
    bind(".legal [data-store-field]", "הורדת קוד המקור המלא והוראות הבנייה", "скачать полный исходный код с инструкциями");
    bind(".legal a[href$='COPYING.txt']", "קריאת הרישיון", "прочитать лицензию");
    paragraph(10, "המאגר מכיל קובצי APK חתומים. עדכון מעל עותק עם אותו מזהה ואותה חתימה שומר בדרך כלל על הנתונים. הסרה או ניקוי האחסון עלולים למחוק אותם. הפעולה עשויה להשתנות ממכשיר למכשיר. כדאי לעיין בהערות התאימות. הקטלוג עצמאי ואינו קשור ל־Google Play או למיזם Myzel המקורי.", "В репозитории размещены подписанные APK. Обновление с тем же идентификатором пакета и подписью обычно сохраняет данные. Удаление или очистка хранилища могут их стереть. Работа приложения зависит от устройства. Проверьте примечания о совместимости. Каталог независим от Google Play и оригинального проекта Myzel.");
    bind("footer a:first-child", "עיון ביישומים", "Каталог приложений");
    bind("footer a:last-child", "הורדת החנויות", "Скачать магазины");
  } else {
    bind("title", "EZ Apps · יישומים לטלפון ולשעון", "EZ Apps · Приложения для телефона и часов");
    bind('meta[name="description"]', "יישומים לטלפון Android ולשעון Wear OS. אפשר להוריד APK ישירות או להתקין את EZ Apps Store.", "Приложения для Android и Wear OS. Скачайте APK напрямую или установите EZ Apps Store.", "content");
    bind(".skip-link", "דילוג ליישומים", "К приложениям");
    bind("header .brand", "דף הבית של EZ Apps", "Главная EZ Apps", "aria-label");
    bind("nav", "ניווט ראשי", "Основное меню", "aria-label");
    bind("nav a:first-child", "יישומים", "Каталог");
    bind("nav a:last-child", "הורדת החנויות", "Магазины");
    bind(".hero-copy .eyebrow", "|לטלפון ולשעון שלך", "|ДЛЯ ТЕЛЕФОНА И ЧАСОВ");
    bind(".hero-title", "כלים קטנים.||", "Приложения||");
    bind(".hero-title span", "לכל יום.", "на каждый день.");
    bind(".intro", "אפשר להוריד יישום לטלפון Android או לשעון Wear OS, או להתקין את החנות כדי לקבל עדכונים.", "Скачайте приложение для телефона Android или часов Wear OS. Чтобы получать обновления, установите магазин.");
    bind(".hero-foot", "הורדה ישירה של קובצי APK עם חתימות המקור", "Прямая загрузка APK с оригинальными подписями");
    bind(".phone-card span", "במילים|שלך.", "Своими|словами.");
    bind(".watch small", "יום שלישי", "ВТОРНИК");
    bind(".watch-steps", "8,827 צעדים", "8 827 шагов");
    bind(".tag-phone,[data-filter=Phone]", "טלפון", "Телефон");
    bind(".tag-watch,[data-filter=Watch]", "שעון", "Часы");
    bind("#install-title", "הורדת EZ Apps Store", "Магазины EZ Apps");
    bind(".store-intro", "בחרו את החנות המתאימה למכשיר שלכם. בשתי המהדורות הקטלוג של EZ Apps כבר מוגדר.", "Выберите магазин для своего устройства. В обеих версиях каталог EZ Apps уже подключён.");
    bind("#download-store", "הורדת EZ Apps Store", "Скачать EZ Apps Store");
    bind("#download-wear-store", "הורדת EZ Wear Store", "Скачать EZ Wear Store");
    bind("#download-store + span", "טלפון · Android 10 ומעלה|כולל יישום לשעון", "Телефон · Android 10 и новее|Включает приложение для часов");
    bind("#download-wear-store + span", "שעון בלבד · Wear OS 3 ומעלה|התקנה ועדכון ישירות מהשעון", "Только часы · Wear OS 3 и новее|Установка и обновление с часов");
    bind(".store-preview", "תמונות ופרטים", "Снимки экрана и описание");
    bind("#wear-setup summary", "הגדרה ראשונית של השעון", "Первая настройка часов");
    bind("#wear-setup p:nth-of-type(1)", "קובץ ה־APK לשעון מיועד ל־Wear OS. מתקינים בטלפון את EZ Apps Store, פותחים את מסך Watch ומבצעים את שלבי ניפוי הבאגים האלחוטי פעם אחת. התהליך מתקין את EZ Wear Store ומאפשר התקנת יישומים. אפשר גם להתקין ישירות בשעון דרך ADB ולאשר גישת התקנה.", "Установите EZ Apps Store на телефон, откройте раздел Watch и один раз настройте беспроводную отладку. Магазин установит EZ Wear Store на часы и настроит разрешение на установку. Можно также установить APK для Wear OS на часы через ADB и выдать разрешение вручную.");
    bind("#wear-setup p:nth-of-type(2)", "פותחים את EZ Wear Store בשעון, מרעננים את הקטלוג ובוחרים בהתקנה או בעדכון. ההורדות מתבצעות ישירות בשעון ללא צורך במחשב או בחיבור קבוע לניפוי באגים. ייתכן שיידרש אישור מ־Android. לאחר התקנת לוח שעון יש לבחור בו בנפרד.", "На часах откройте EZ Wear Store, обновите каталог и выберите установку или обновление. Дальнейшие загрузки идут прямо на часы без компьютера и постоянного подключения отладки. Android может запросить подтверждение. После установки циферблата выберите его вручную.");
    bind("#wear-setup p:nth-of-type(3)", "אם מסך הרשאת ההתקנה מוסתר בשעון, אפשר להעניק את ההרשאה פעם אחת דרך ADB.", "Если экран разрешения на часах скрыт, выполните эту команду ADB один раз.");
    bind("#wear-setup p:nth-of-type(4)", "ייתכן שיידרשו הרשאות נוספות לפי הוראות היישום. ללוחות השעון בקטלוג נדרשת Wear OS 5 ומעלה עם Watch Face Format 2. ההתקנה עשויה להשתנות בין שעונים. התאימות לא נבדקה בכל הדגמים.", "Проверьте дополнительные разрешения в описании приложения. Для циферблатов требуются Wear OS 5 или новее и Watch Face Format 2. Порядок установки зависит от часов. Совместимость проверена не на всех моделях.");
    bind("#store-help summary", "התקנה, תאימות וקוד מקור", "Установка, совместимость и исходный код");
    bind("#store-help li:first-child", "מורידים ומתקינים את EZ Apps Store בטלפון.", "Скачайте и установите EZ Apps Store на телефон.");
    bind("#store-help li:nth-child(2)", "פותחים את החנות וממתינים לטעינת הקטלוג.", "Откройте магазин и дождитесь загрузки каталога.");
    bind("#store-help li:last-child", "בוחרים יישום. אם Android מבקש, מאשרים התקנה מהחנות.", "Выберите приложение. Если Android попросит, разрешите установку из EZ Apps Store.");
    bind("#store-help p:first-of-type", "במהדורת Myzel שלנו מוגדר רק הקטלוג של EZ Apps. היא פועלת לצד Myzel המקורי. עדכון עם אותו מזהה חבילה ואותה חתימה שומר בדרך כלל על ההגדרות. חריגים המחייבים התקנה חדשה מפורטים בהוראות היישום. לשעון פותחים בטלפון את מסך Watch פעם אחת. החבילה כוללת את EZ Wear Store.", "Наша версия Myzel устанавливается рядом с оригинальной и содержит только каталог EZ Apps. Обновление с тем же пакетом и подписью обычно сохраняет настройки. Если нужна отдельная установка, это указано в описании приложения. Для часов один раз откройте раздел Watch на телефоне. EZ Wear Store входит в комплект.");
    bind("#store-help p:last-of-type", "מבוסס על קוד פתוח של Myzel מאת needanapp.de. | · |. שתי החנויות והיישומים מתעדכנים דרך הקטלוג. ניתן גם להוריד ישירות מהאתר.", "На основе открытого проекта Myzel от needanapp.de. | · |. Обе версии магазина и приложения можно обновлять через каталог или скачивать напрямую.");
    bind("#store-source", "קוד מקור תואם והוראות בנייה", "Исходный код и инструкции по сборке");
    bind("#existing-store summary", "כבר משתמשים ב־Myzel או ביישום F-Droid אחר?", "Уже пользуетесь Myzel или другим клиентом F-Droid?");
    bind("#existing-store p:first-of-type", "אפשר להוסיף את קטלוג EZ Apps ליישום הקיים. שאר המאגרים יישארו ללא שינוי.", "Добавьте каталог EZ Apps в свой клиент. Остальные репозитории сохранятся.");
    bind("#copy-repo", "העתקת קישור למאגר", "Скопировать ссылку");
    bind("#open-repo", "פתיחה ביישום המאגרים", "Открыть в клиенте");
    bind(".repo-label", "קישור למאגר", "Ссылка на репозиторий");
    bind("#repo-url", "קישור למאגר", "Ссылка на репозиторий", "aria-label");
    bind("#existing-store .muted", "טביעת האצבע מזהה את מפתח החתימה של הקטלוג.", "Отпечаток позволяет проверить ключ подписи каталога.");
    bind(".collection .eyebrow", "הקטלוג", "КАТАЛОГ");
    bind("#collection-title", "איזה יישום מתאים לך?", "Выберите приложение");
    bind(".filters", "סינון לפי מכשיר", "Фильтр по устройству", "aria-label");
    bind("[data-filter=All]", "הכול", "Все");
    bind("#search", "חיפוש יישומים", "Поиск приложений", "aria-label");
    bind("#search", "חיפוש יישום…", "Найти приложение…", "placeholder");
    bind("#empty h3", "לא נמצאו יישומים מתאימים", "Ничего не найдено");
    bind("#empty p", "אפשר לנסות חיפוש אחר או להציג את כל היישומים.", "Измените запрос или откройте весь каталог.");
    bind("#reset-search", "הצגת כל היישומים", "Показать все приложения");
    bind("#error h3", "טעינת הקטלוג נכשלה", "Не удалось загрузить каталог");
    bind("#error p", "בדקו את החיבור ונסו שוב או |.", "Проверьте подключение и повторите попытку или |.");
    bind("#error a", "עברו למאגר", "откройте репозиторий");
    bind("#retry-catalog", "ניסיון נוסף", "Повторить");
    bind("footer p", "כלים קטנים למכשירים של יום־יום.", "Небольшие приложения на каждый день.");
    bind("#visit-counter span", "ביקורים", "Посещения");
    bind("#visit-counter img", "סך כל הטעינות של דף הקטלוג", "Всего загрузок каталога", "alt");
    bind('footer a[href^="privacy"]', "פרטיות ורישיונות", "Конфиденциальность и лицензии");
  }
  bind(".languages", "שפה", "Язык", "aria-label");
  const controls = document.querySelector(".languages");
  const links = [...document.querySelectorAll('a[href]')].filter(a =>
    /^(?:\.\/|\.\/#(?:apps|install)|privacy\.html|repo\/index\.html)$/.test(a.getAttribute("href")));
  function apply(remember) {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "he" ? "rtl" : "ltr";
    if (remember) {
      try { localStorage.setItem(key, language); } catch { /* URL still works. */ }
    }
    updates.forEach(update => update());
    if (controls) controls.hidden = false;
    for (const button of document.querySelectorAll("[data-lang]"))
      button.setAttribute("aria-pressed", String(language === button.dataset.lang));
    if (remember || language !== "en") for (const link of links) {
      const target = new URL(link.href);
      target.searchParams.set("lang", language);
      link.href = target.href;
    }
    const count = document.querySelector("#count");
    if (count && document.querySelector("#app-grid")?.getAttribute("aria-busy") === "true")
      count.textContent = pick("Loading the catalog…", "הקטלוג בטעינה…", "Загрузка каталога…");
    window.dispatchEvent(new Event("ez-language"));
  }
  controls?.addEventListener("click", event => {
    const lang = event.target.closest("[data-lang]")?.dataset.lang;
    if (!languages.includes(lang)) return;
    language = lang;
    const current = new URL(location.href);
    current.searchParams.set("lang", lang);
    history.replaceState(history.state, "", current);
    apply(true);
  });
  window.EZLanguage = {pick};
  apply(languages.includes(explicit));
})();
