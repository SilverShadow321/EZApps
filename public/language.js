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
  } else if (legal) {
    bind("title", "פרטיות ורישיונות · App Store", "Конфиденциальность и лицензии · App Store");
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
    bind("#visit-notice p", "הסכום כולל את טעינות הדף שנספרו בעבר. החל מגרסה 1.2.18 של האתר, שתי כתובות הקטלוג חולקות מונה שמוסיף ביקור אחד לכל כתובת IP ציבורית שונה. רענון הדף או שימוש באותה כתובת ממכשיר נוסף לא מגדילים את הספירה. כתובת חדשה עשויה להיספר שוב. המונה ממיר את כתובת ה־IP לקוד בעזרת מפתח סודי ושומר את הקוד כל עוד המונה פעיל. המונה אינו שומר את הכתובת המקורית ואינו משתמש בעוגיות. הסכום אינו מייצג מספר אנשים ייחודיים.", "В общее число входят прежние загрузки страницы. Начиная с версии сайта 1.2.18 оба адреса каталога используют общий счётчик. Каждый новый публичный IP-адрес добавляет одно посещение. Обновление страницы или вход с другого устройства с тем же IP не увеличивает счётчик. Если IP изменится, посещение может засчитаться ещё раз. С помощью секретного ключа счётчик преобразует IP-адрес в код и хранит этот код, пока работает счётчик. Исходный адрес не сохраняется. Файлы cookie не используются. Это не число уникальных людей.");
    bind(".legal p:nth-of-type(2) a:first-child", "מדיניות הפרטיות של GitHub", "политика конфиденциальности GitHub");
    bind(".legal p:nth-of-type(2) a:last-child", "אתר הפרויקט", "странице проекта");
    paragraph(3, "לכל יישום הגדרות, הרשאות והודעות משלו. כדאי לעיין בהן לפני השימוש. EZ Translate שולח טקסט מסומן לספק הבינה המלאכותית שבחרתם. EZ Caller ID משתמש בחשבון WhatsApp המקושר לחיפוש פרופילים. EZ Floating Stocks מקבל נתוני שוק מספקים חיצוניים. יישומים מסוימים מציעים לשלוח לפי בקשתכם דוח אבחון לשירות Firebase של המפתח. אין לכלול בדוח סיסמאות או קודי אימות.", "Перед использованием приложения проверьте его настройки, разрешения и уведомления. EZ Translate отправляет выделенный текст выбранному поставщику ИИ. EZ Caller ID ищет профили через ваш аккаунт WhatsApp. EZ Floating Stocks получает рыночные данные от сторонних поставщиков. В некоторых приложениях по вашему запросу можно отправить диагностический отчёт в Firebase разработчика. Не включайте пароли и коды подтверждения.");
    paragraph(4, "EZ Watch Monitor שומר נתונים בשעון. DevSwitch Wear בודק בשעון עצמו את מצב ניפוי הבאגים האלחוטי. ההרשאות הנדרשות מפורטות בהוראות ההתקנה של כל יישום.", "EZ Watch Monitor хранит данные на часах. DevSwitch Wear проверяет настройку беспроводной отладки на самих часах. Нужные разрешения указаны в инструкциях к приложениям.");
    paragraph(5, "אלא אם צוין רישיון אחר בחבילה, הקוד המקורי של יישומי EZ הוא קנייני. הורדה ציבורית מתירה להתקין את היישום ולהשתמש בו בלי לשנות את רישיון קוד המקור או רכיבי צד שלישי. רישיונות והודעות של צדדים שלישיים נשמרים בקובצי APK.", "Если в пакете не указана другая лицензия, исходный код приложений EZ остаётся проприетарным. Публичная загрузка разрешает установку и использование приложения. Лицензии исходного кода и сторонних компонентов сохраняются. Сторонние лицензии и уведомления остаются в APK.");
    paragraph(6, "DevSwitch Wear מבוסס על | ומופץ ברישיון GPL-3.0-or-later. |.", "DevSwitch Wear создан на основе | и распространяется по лицензии GPL-3.0-or-later. |.");
    bind('[data-app-source="DevSwitchWear"]', "הורדת קוד המקור של DevSwitch Wear", "Скачать исходный код DevSwitch Wear");
    paragraph(7, "לפי בחירתכם EZ ScreenShot שומר תמונות וסרטונים בגלריה או באחסון הפרטי של היישום. האחסון מסתמך על הבידוד של Android ללא הצפנה נוספת. יש לייצא קבצים פרטיים לפני הסרה או ניקוי נתונים. אין צורך בחשבון, אין איסוף נתוני שימוש ואין העלאה אוטומטית של מדיה.", "EZ ScreenShot сохраняет фото и видео в галерее телефона или в личном хранилище приложения. Его защищает изоляция Android без дополнительного шифрования. Экспортируйте личные файлы перед удалением приложения или очисткой данных. Приложение не требует аккаунта, не собирает аналитику и не загружает файлы автоматически в сеть.");
    paragraph(8, "מבוסס על Secure Snap של Sazen Labs ברישיון GPL-3.0-only. |.", "На основе Secure Snap от Sazen Labs, лицензия GPL-3.0-only. |.");
    bind('[data-app-source="EZScreenShot"]', "הורדת קוד המקור של EZ ScreenShot", "Скачать исходный код EZ ScreenShot");
    paragraph(9, "EZ App Store מבוסס על | ברישיון GPL-3.0-or-later. החנות בשעון מורידה יישומים ישירות ושומרת בו את הקטלוג. החנות אינה שולחת את רשימת היישומים המותקנים או נתוני שימוש. | או |.", "EZ App Store основан на | и распространяется по лицензии GPL-3.0-or-later. Магазин на часах хранит каталог локально, скачивает приложения напрямую и не отправляет список установленных приложений или статистику использования. Можно | или |.");
    bind(".legal p:nth-of-type(9) a:first-child", "Myzel מאת needanapp.de", "Myzel от needanapp.de");
    bind(".legal [data-store-field]", "הורדת קוד המקור לשתי החנויות", "скачать исходный код обоих магазинов");
    bind(".legal a[href$='COPYING.txt']", "קריאת הרישיון", "прочитать лицензию");
    paragraph(10, "כדי לשמור על הנתונים התקינו את העדכון מעל היישום הקיים. בדקו את הוראות ההתקנה למקרים חריגים. הסרה או ניקוי האחסון עלולים למחוק את הנתונים. EZ Apps עצמאי ואינו קשור ל־Google Play או ל־Myzel.", "Чтобы сохранить данные, устанавливайте обновление поверх текущей версии. Исключения указаны в инструкции к приложению. Удаление приложения или очистка хранилища может стереть данные. EZ Apps независим от Google Play и Myzel.");
    bind("footer a:first-child", "עיון ביישומים", "Каталог приложений");
    bind("footer a:last-child", "הורדת החנויות", "Скачать магазины");
  } else {
    bind("title", "App Store · יישומים לטלפון ולשעון", "App Store · Приложения для телефона и часов");
    bind('meta[name="description"]', "יישומים לטלפון Android ולשעון Wear OS. אפשר להוריד APK ישירות או להתקין את EZ App Store.", "Приложения для Android и Wear OS. Скачайте APK напрямую или установите EZ App Store.", "content");
    bind(".skip-link", "דילוג ליישומים", "К приложениям");
    bind("header .brand", "דף הבית של App Store", "Главная App Store", "aria-label");
    bind("nav", "ניווט ראשי", "Основное меню", "aria-label");
    bind("nav a:first-child", "יישומים", "Каталог");
    bind("nav a:last-child", "הורדת החנויות", "Магазины");
    bind(".hero-copy .eyebrow", "|לטלפון ולשעון שלך", "|ДЛЯ ТЕЛЕФОНА И ЧАСОВ");
    bind(".hero-title", "כלים קטנים.||", "Приложения||");
    bind(".hero-title span", "לכל יום.", "на каждый день.");
    bind(".intro", "אפשר להוריד יישום לטלפון Android או לשעון Wear OS, או להתקין את החנות כדי לקבל עדכונים.", "Скачайте приложение для телефона Android или часов Wear OS. Чтобы получать обновления, установите магазин.");
    bind("[data-filter=Phone]", "טלפון", "Телефон");
    bind("[data-filter=Watch]", "שעון", "Часы");
    bind("#install-title", "הורדת EZ App Store", "Магазины EZ Apps");
    bind(".store-intro", "ב־EZ App Store תמצאו אפליקציות לטלפון Android. ב־EZ Wear Store תמצאו אפליקציות ולוחות שעון ל־Wear OS.", "В EZ App Store вы найдёте приложения для телефонов Android, а в EZ Wear Store — приложения и циферблаты для часов Wear OS.");
    bind("#download-store", "הורדת EZ App Store", "Скачать EZ App Store");
    bind("#download-wear-store, #watch-phone-steps [download]", "הורדת EZ Wear Store", "Скачать EZ Wear Store");
    bind("#download-store + span", "טלפון · Android 10 ומעלה", "Телефон · Android 10 и новее");
    bind("#watch-platform", "רק לשעון · Wear OS 3 ומעלה", "Только часы · Wear OS 3 и новее");
    bind(".store-preview", "תמונות ופרטים", "Снимки экрана и описание");
    bind("#watch-setup-title", "התקנה מהטלפון", "Установка с телефона");
    bind("#wear-setup > summary", "התקנת EZ Wear Store מהטלפון או מהמחשב", "Установка EZ Wear Store с телефона или компьютера");
    bind("#watch-phone-title", "מהטלפון בעזרת File Browser", "С телефона через File Browser");
    bind("#watch-phone-steps li:nth-child(1)", "בשעון התקינו את | של Orienlabs LLC מחנות Google Play. חברו את השעון ואת הטלפון לאותה רשת Wi-Fi.", "На часах установите | от Orienlabs LLC из Google Play. Подключите часы и телефон к одной сети Wi-Fi.");
    bind("#watch-phone-steps li:nth-child(2)", "בטלפון לחצו על | ושמרו את קובץ ה־APK.", "На телефоне нажмите «|» и сохраните APK.");
    bind("#watch-phone-steps li:nth-child(3)", "בשעון פתחו את File Browser ולחצו על Start Server. סרקו את קוד ה־QR במצלמת הטלפון כדי לפתוח את דף ההעברה בדפדפן.", "На часах откройте File Browser и нажмите Start Server. Отсканируйте QR-код камерой телефона, чтобы открыть страницу передачи файлов в браузере.");
    bind("#watch-phone-steps li:nth-child(4)", "בטלפון העלו את קובץ ה־APK לתיקייה Files. בשעון פתחו את הקובץ ולחצו על התקנה. אם תתבקשו, אפשרו התקנת אפליקציות דרך File Browser. בסיום עצרו את השרת.", "На телефоне загрузите APK в раздел Files. На часах откройте файл и нажмите «Установить». Если появится запрос, разрешите установку из File Browser. Когда закончите, остановите сервер.");
    bind(".watch-guide", "מדריך", "Справка");
    bind("#watch-guide-link", "מדריך להתקנה עם File Browser", "Справка по установке через File Browser", "aria-label");
    bind(".watch-guide[href='#watch-adb-phone']", "מדריך להתקנה עם GeminiMan", "Справка по установке через GeminiMan", "aria-label");
    bind("#watch-adb-phone > summary", "חלופה: התקנה דרך GeminiMan WearOS Manager בטלפון", "Другой способ: GeminiMan WearOS Manager на телефоне");
    bind("#watch-adb-phone li:nth-child(1)", "התקינו את | בטלפון Android. שמרו בטלפון את קובץ ה־APK של EZ Wear Store וחברו את שני המכשירים לאותה רשת Wi-Fi.", "Установите | на телефон Android. Сохраните на телефоне APK магазина EZ Wear Store и подключите оба устройства к одной сети Wi-Fi.");
    bind("#watch-adb-phone li:nth-child(2)", "בשעון פתחו את ההגדרות ועברו לאפשרויות למפתחים. הפעילו ניפוי באגים באמצעות ADB וניפוי באגים אלחוטי, ואז לחצו על צימוד מכשיר חדש.", "На часах откройте «Настройки» → «Для разработчиков». Включите отладку по ADB и беспроводную отладку, затем нажмите «Подключить новое устройство».");
    bind("#watch-adb-phone li:nth-child(3)", "בטלפון פתחו את GeminiMan ובצעו צימוד באמצעות הכתובת, היציאה והקוד שמופיעים בשעון. חזרו למסך הראשי של ניפוי באגים אלחוטי בשעון כדי לבדוק את יציאת החיבור. היא עשויה להיות שונה מיציאת הצימוד.", "В GeminiMan на телефоне выполните сопряжение, указав адрес, порт и код с часов. Вернитесь на основной экран беспроводной отладки на часах и проверьте порт подключения. Он может отличаться от порта сопряжения.");
    bind("#watch-adb-phone li:nth-child(4)", "התחברו ב־GeminiMan, לחצו על Install APK ובחרו בקובץ ששמרתם. אם תתבקשו, אשרו בשעון. לאחר ההתקנה כבו את ניפוי הבאגים האלחוטי.", "Подключитесь в GeminiMan, нажмите Install APK и выберите сохранённый файл. Если потребуется, подтвердите установку на часах. После установки выключите беспроводную отладку.");
    bind(".computer-setup summary", "מהמחשב בעזרת ADB", "С компьютера через ADB");
    bind(".computer-setup p", "שמרו את קובץ ההתקנה לשעון בשם EZWearStore.apk. חברו את השעון למחשב באמצעות ADB והריצו את הפקודה הבאה.", "Сохраните APK для часов под именем EZWearStore.apk. Подключите часы к компьютеру через ADB и выполните команду ниже.");
    bind("#watch-after-title", "לאחר ההתקנה", "После установки");
    bind("#wear-setup > p:nth-of-type(1)", "פתחו את EZ Wear Store בשעון. עברו להגדרות ואז להרשאת התקנה ואפשרו לחנות להתקין אפליקציות. ההרשאה נפרדת מזו של File Browser.", "На часах откройте EZ Wear Store. В разделе «Настройки» выберите «Разрешение на установку» и разрешите магазину устанавливать приложения. У File Browser отдельное разрешение.");
    bind("#wear-setup > p:nth-of-type(2)", "רעננו את הרשימה, בחרו אפליקציה ולחצו על התקנה או עדכון. אם תתבקשו, אשרו בשעון.", "Обновите список, выберите приложение и нажмите «Установить» или «Обновить». Если потребуется, подтвердите действие на часах.");
    bind("#wear-setup > p:nth-of-type(3)", "ללוחות השעון נדרשת Wear OS 5 ומעלה. לאחר ההתקנה לחצו לחיצה ארוכה על הלוח הנוכחי ובחרו בלוח החדש.", "Для циферблатов нужна Wear OS 5 или новее. После установки нажмите и удерживайте текущий циферблат и выберите новый.");
    bind(".setup-help summary", "אם מסך הרשאת ההתקנה לא נפתח", "Если нет экрана разрешения установки");
    bind(".setup-help p", "חברו את השעון למחשב בעזרת ADB והריצו את הפקודה פעם אחת.", "Подключите часы к компьютеру через ADB и выполните эту команду один раз.");
    bind("#store-help summary", "התקנה ועדכון של יישומים בטלפון", "Установка и обновление приложений на телефоне");
    bind("#store-help li:first-child", "הורידו את EZ App Store או יישום בודד ופתחו את הקובץ שהורדתם.", "Скачайте EZ App Store или отдельное приложение и откройте загруженный файл.");
    bind("#store-help li:nth-child(2)", "אם Android מבקש אישור, אפשרו התקנה מהדפדפן או ממנהל הקבצים. חזרו למסך ההתקנה ולחצו על התקנה.", "Если Android запросит разрешение, разрешите установку из браузера или файлового менеджера. Вернитесь и нажмите «Установить».");
    bind("#store-help li:last-child", "בחנות בחרו יישום ולחצו על התקנה. אשרו התקנות מהחנות אם תתבקשו.", "В EZ App Store выберите приложение и нажмите «Установить». Разрешите установку из магазина, если потребуется.");
    bind("#store-help p:first-of-type", "כדי לשמור על ההגדרות, לחצו על עדכון בחנות או התקינו את הגרסה החדשה מעל הקיימת. לפני הסרת גרסה ישנה בדקו את הוראות היישום.", "Чтобы сохранить настройки, выберите обновление в магазине или установите новую версию поверх текущей. Перед удалением старой версии проверьте инструкцию к приложению.");
    bind("#existing-store summary", "כבר משתמשים ב־Myzel או ביישום F-Droid אחר?", "Уже пользуетесь Myzel или другим клиентом F-Droid?");
    bind("#existing-store p:first-of-type", "אפשר להוסיף את קטלוג EZ Apps ליישום הקיים. שאר המאגרים יישארו ללא שינוי.", "Добавьте каталог EZ Apps в свой клиент. Остальные репозитории сохранятся.");
    bind("#copy-repo", "העתקת קישור למאגר", "Скопировать ссылку");
    bind("#open-repo", "פתיחה ביישום המאגרים", "Открыть в клиенте");
    bind(".repo-label", "קישור למאגר", "Ссылка на репозиторий");
    bind("#repo-url", "קישור למאגר", "Ссылка на репозиторий", "aria-label");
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
