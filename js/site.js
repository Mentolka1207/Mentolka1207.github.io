document.addEventListener('DOMContentLoaded', () => {
    function safeGetStorage(key, storage = window.localStorage) {
        try {
            return storage.getItem(key);
        } catch {
            return null;
        }
    }

    function safeSetStorage(key, value, storage = window.localStorage) {
        try {
            storage.setItem(key, value);
            return true;
        } catch {
            return false;
        }
    }

    // =========================================================
    // 0. УПРАВЛЕНИЕ ЦВЕТОВЫМИ ПРОФИЛЯМИ (CYAN / AMBER / GNOME)
    // =========================================================
    const VALID_THEMES = ['cyan', 'amber', 'gnome'];
    const VALID_LANGS = ['ru', 'uk', 'en'];
    const themeButtons = document.querySelectorAll('[data-set-theme]');
    const langButtons = document.querySelectorAll('[data-set-lang]');
    const exportPdfBtn = document.getElementById('export-pdf-btn');

    const I18N = {
        ru: {
            'hero.title': 'Привет, я Максим',
            'hero.tagline': 'Linux · Системное программирование · AI · Геймдев',
            'hero.exportPdf': '[⬇ EXPORT_SPEC.PDF]',
            'spec.heading': 'О себе',
            'nav.spec': 'О себе',
            'nav.modules': 'Проекты',
            'nav.matrix': 'Стек',
            'nav.telemetry': 'Активность',
            'nav.io': 'Связь',
            'spec.bio': 'Создаю собственные ОС, дистрибутивы Linux и десктопные окружения, экспериментирую с AI на уровне ядра и с локальными LLM. Также пишу браузерные 3D-игры.',
            'modules.heading': 'Проекты',
            'matrix.heading': 'Стек',
            'telemetry.heading': 'Активность',
            'matrix.bank1': 'Языки программирования',
            'matrix.bank2': 'Системы и инструменты',
            'matrix.bank3': 'Фреймворки, Геймдев и AI',
            'io.heading': 'Связь',
            'io.quote': '«Сначала сделай, потом оптимизируй»',
            'arch.cardBtn': '[SPEC // ARCH]',
            'arch.closeBtn': '[✕ CLOSE // ESC]',
            'arch.sec.topology': '0xT0 // ТОПОЛОГИЯ И ПОТОК ДАННЫХ',
            'arch.sec.schematic': '0xS0 // СХЕМА ШИН И ПОДСИСТЕМ',
            'arch.sec.decisions': '0xD0 // ИНЖЕНЕРНЫЕ РЕШЕНИЯ (UNDER THE HOOD)'
        },
        uk: {
            'hero.title': 'Привіт, я Максим',
            'hero.tagline': 'Linux · Системне програмування · AI · Геймдев',
            'hero.exportPdf': '[⬇ EXPORT_SPEC.PDF]',
            'spec.heading': 'Про себе',
            'nav.spec': 'Про себе',
            'nav.modules': 'Проєкти',
            'nav.matrix': 'Стек',
            'nav.telemetry': 'Активність',
            'nav.io': 'Зв’язок',
            'spec.bio': 'Створюю власні ОС, дистрибутиви Linux і десктопні середовища, експериментую з AI на рівні ядра та з локальними LLM. Також пишу браузерні 3D-ігри.',
            'modules.heading': 'Проєкти',
            'matrix.heading': 'Стек',
            'telemetry.heading': 'Активність',
            'matrix.bank1': 'Мови програмування',
            'matrix.bank2': 'Системи та інструменти',
            'matrix.bank3': 'Фреймворки, Геймдев та AI',
            'io.heading': 'Зв’язок',
            'io.quote': '«Спочатку зроби, потім оптимізуй»',
            'arch.cardBtn': '[SPEC // ARCH]',
            'arch.closeBtn': '[✕ CLOSE // ESC]',
            'arch.sec.topology': '0xT0 // ТОПОЛОГІЯ ТА ПОТІК ДАНИХ',
            'arch.sec.schematic': '0xS0 // СХЕМА ШИН І ПІДСИСТЕМ',
            'arch.sec.decisions': '0xD0 // ІНЖЕНЕРНІ РІШЕННЯ (UNDER THE HOOD)'
        },
        en: {
            'hero.title': "Hi, I'm Maxim",
            'hero.tagline': 'Linux · Systems Programming · AI · Game Dev',
            'hero.exportPdf': '[⬇ EXPORT_SPEC.PDF]',
            'spec.heading': 'About',
            'nav.spec': 'About',
            'nav.modules': 'Projects',
            'nav.matrix': 'Stack',
            'nav.telemetry': 'Activity',
            'nav.io': 'Contact',
            'spec.bio': 'I build my own operating systems, Linux distros and desktop environments, and experiment with AI at the kernel level and with local LLMs. I also make browser 3D games.',
            'modules.heading': 'Projects',
            'matrix.heading': 'Stack',
            'telemetry.heading': 'Activity',
            'matrix.bank1': 'Programming Languages',
            'matrix.bank2': 'Systems & Tooling',
            'matrix.bank3': 'Frameworks, Game Dev & AI',
            'io.heading': 'Contact',
            'io.quote': '"Make it work first, then optimize"',
            'arch.cardBtn': '[SPEC // ARCH]',
            'arch.closeBtn': '[✕ CLOSE // ESC]',
            'arch.sec.topology': '0xT0 // TOPOLOGY & SIGNAL FLOW',
            'arch.sec.schematic': '0xS0 // BUS & SUBSYSTEM SCHEMATIC',
            'arch.sec.decisions': '0xD0 // ENGINEERING DECISIONS (UNDER THE HOOD)'
        }
    };

    const I18N_PROJECTS = {
        ru: {
            ai_m_os: 'AI-powered OS на базе Arch Linux. Собственный планировщик в ядре, GNOME 50 + glassmorphism, D-Bus, Go-демоны, C# монитор.',
            mls: 'Минималистичный дистрибутив на Artix (runit + XFCE + Flatpak + Calamares).',
            'my-web-rts': 'Браузерная 3D RTS с поиском пути на базе Flow Fields и A*, формациями отрядов, FSM-ИИ и выживанием против волн.',
            _default: 'Репозиторий проекта на GitHub.'
        },
        uk: {
            ai_m_os: 'AI-powered OS на базі Arch Linux. Власний планувальник у ядрі, GNOME 50 + glassmorphism, D-Bus, Go-демони, C# монітор.',
            mls: 'Мінімалістичний дистрибутив на Artix (runit + XFCE + Flatpak + Calamares).',
            'my-web-rts': 'Браузерна 3D RTS із пошуком шляху на базі Flow Fields та A*, формаціями загонів, FSM-ШІ та виживанням проти хвиль.',
            _default: 'Репозиторій проєкту на GitHub.'
        },
        en: {
            ai_m_os: 'AI-powered OS based on Arch Linux: custom kernel scheduler, GNOME 50 + glassmorphism, D-Bus, Go daemons, C# monitor.',
            mls: 'Minimalist Linux distro based on Artix (runit + XFCE + Flatpak + Calamares).',
            'my-web-rts': 'Browser 3D RTS featuring Flow Fields & A* pathfinding, squad formations, FSM AI, and wave survival.',
            _default: 'Project repository on GitHub.'
        }
    };

    let currentLang = 'ru';

    function normalizeLang(langName) {
        return langName === 'ua' ? 'uk' : langName;
    }

    function applyLanguage(langName) {
        const normalized = normalizeLang(langName);
        if (!VALID_LANGS.includes(normalized)) return false;
        currentLang = normalized;
        document.documentElement.lang = normalized;
        document.documentElement.setAttribute('data-lang', normalized);
        safeSetStorage('datasheet_lang', normalized);

        langButtons.forEach(btn => {
            const isActive = btn.getAttribute('data-set-lang') === normalized;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });

        const dict = I18N[normalized];
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (key && dict[key]) el.textContent = dict[key];
        });
        document.querySelectorAll('[data-i18n-html]').forEach(el => {
            const key = el.getAttribute('data-i18n-html');
            if (key && dict[key]) el.innerHTML = dict[key];
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
            const key = el.getAttribute('data-i18n-placeholder');
            if (key && dict[key]) el.setAttribute('placeholder', dict[key]);
        });

        const projDict = I18N_PROJECTS[normalized];
        const defaultDescs = new Set(Object.values(I18N_PROJECTS).map(d => d._default));
        document.querySelectorAll('.project-glass-card').forEach(card => {
            const url = card.getAttribute('data-proj-url') || '';
            const repoSlug = url.split('/').filter(Boolean).pop()?.toLowerCase() || '';
            const curDesc = card.getAttribute('data-proj-desc') || '';
            const nextDesc = projDict[repoSlug]
                || (defaultDescs.has(curDesc) ? projDict._default : null);
            if (!nextDesc) return;
            card.setAttribute('data-proj-desc', nextDesc);
            const descEl = card.querySelector('.card-desc');
            if (descEl) descEl.textContent = nextDesc;
        });

        if (archModal?.classList.contains('open') && activeArchKey) {
            renderArchModal(activeArchKey);
        }

        if (typeof syncProjectsRegistry === 'function' && projectsInitialized) {
            syncProjectsRegistry();
        }
        return true;
    }

    let projectsInitialized = false;

    function applyTheme(themeName) {
        if (!VALID_THEMES.includes(themeName)) return false;
        document.documentElement.setAttribute('data-theme', themeName);
        safeSetStorage('datasheet_theme', themeName);
        themeButtons.forEach(btn => {
            const isActive = btn.getAttribute('data-set-theme') === themeName;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', String(isActive));
        });
        return true;
    }

    const storedTheme = safeGetStorage('datasheet_theme');
    const domTheme = document.documentElement.getAttribute('data-theme');
    const initialTheme = VALID_THEMES.includes(storedTheme)
        ? storedTheme
        : (VALID_THEMES.includes(domTheme) ? domTheme : 'cyan');
    applyTheme(initialTheme);

    themeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            applyTheme(btn.getAttribute('data-set-theme'));
        });
    });

    langButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            applyLanguage(btn.getAttribute('data-set-lang'));
        });
    });

    if (exportPdfBtn) {
        exportPdfBtn.addEventListener('click', () => {
            if (simModal?.classList.contains('open')) closeSimulation();
            if (archModal?.classList.contains('open')) closeArchModal();
            if (window.AimOs?.isOpen) window.AimOs.shutdown();
            // печать с небольшой задержкой: окно печати блокирует страницу,
            // и Plerdy должен успеть отправить клик (событие 1207000004)
            setTimeout(() => window.print(), 150);
        });
    }

    // =========================================================
    // 1. SPOTLIGHT EFFECT (ДИНАМИЧЕСКИЙ БЛИК НА КАРТОЧКАХ)
    // =========================================================
    const spotlightCards = document.querySelectorAll('.project-glass-card, .matrix-cell, .io-port-card');

    spotlightCards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
            card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
        });
    });

    // =========================================================
    // 2. МОДАЛЬНОЕ ОКНО СИМУЛЯЦИИ (БЕЗ ЗАВИСАНИЙ GPU И СКРОЛЛА)
    // =========================================================
    const SIM_LOAD_TIMEOUT_MS = 12000;
    const SIM_TRUSTED_HOSTS = new Set([
        'mentolka1207.github.io',
        ...(window.location.hostname ? [window.location.hostname.toLowerCase()] : [])
    ]);

    const pageShell = document.querySelector('.datasheet-wrapper');
    const simModal = document.getElementById('sim-modal');
    const simIframe = document.getElementById('sim-iframe');
    const simTitle = document.getElementById('sim-modal-title');
    const simExternal = document.getElementById('sim-external-link');
    const simCloseBtn = document.getElementById('sim-close-btn');
    const simLoader = document.getElementById('sim-loader');
    const archModal = document.getElementById('arch-modal');
    const archModalTitle = document.getElementById('arch-modal-title');
    const archModalBody = document.getElementById('arch-modal-body');
    const archCloseBtn = document.getElementById('arch-close-btn');
    const archRepoLink = document.getElementById('arch-repo-link');
    const archLaunchBtn = document.getElementById('arch-launch-btn');
    const archTabButtons = document.querySelectorAll('[data-arch-tab]');

    let simRafId = 0;
    let simLoadTimeoutId = 0;
    let simLoadToken = 0;
    let lastSimFocus = null;
    let activeArchKey = '';
    let lastArchFocus = null;

    function validateSimUrl(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string') return null;
        try {
            const parsed = new URL(rawUrl, window.location.origin);
            const hostname = parsed.hostname.toLowerCase();
            const isLocalHttp = parsed.protocol === 'http:'
                && (hostname === 'localhost' || hostname === '127.0.0.1');
            if (parsed.protocol !== 'https:' && !isLocalHttp) return null;
            if (!SIM_TRUSTED_HOSTS.has(hostname)) return null;
            return parsed.href;
        } catch {
            return null;
        }
    }

    function getFocusableElements(container) {
        if (!container) return [];
        const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
        return Array.from(container.querySelectorAll(selector)).filter(el =>
            !el.closest('[hidden], [inert]')
            && el.getClientRects().length > 0
            && window.getComputedStyle(el).visibility !== 'hidden'
        );
    }

    function clearSimPending() {
        if (simRafId) {
            cancelAnimationFrame(simRafId);
            simRafId = 0;
        }
        if (simLoadTimeoutId) {
            clearTimeout(simLoadTimeoutId);
            simLoadTimeoutId = 0;
        }
    }

    function setSimLoaderState(state, message, fallbackUrl = '') {
        if (!simLoader) return;
        if (state === 'hidden') {
            simLoader.style.display = 'none';
            simLoader.classList.remove('is-error');
            simLoader.textContent = '';
            return;
        }

        simLoader.style.display = 'flex';
        simLoader.classList.toggle('is-error', state === 'error');
        simLoader.textContent = '';

        const label = document.createElement('span');
        label.textContent = message;
        simLoader.appendChild(label);

        if (state === 'error') {
            const note = document.createElement('p');
            note.className = 'sim-loader-error-note';
            note.textContent = 'Проверьте подключение или ограничения встраивания внешнего ресурса.';
            simLoader.appendChild(note);

            if (fallbackUrl) {
                const link = document.createElement('a');
                link.href = fallbackUrl;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.className = 'cmd-chip';
                link.textContent = 'OPEN_IN_NEW_TAB ↗';
                simLoader.appendChild(link);
            }
        }
    }

    function openSimulation(url, title) {
        if (!simModal || !simIframe) return;
        const safeUrl = validateSimUrl(url);
        if (!safeUrl) {
            console.warn('[SIM] Blocked untrusted or invalid simulation URL:', url);
            return;
        }

        if (archModal?.classList.contains('open')) {
            closeArchModal();
        }

        if (!simModal.classList.contains('open')) {
            lastSimFocus = document.activeElement;
        }
        const token = ++simLoadToken;
        clearSimPending();

        if (simTitle) {
            simTitle.textContent = `0xEXEC // ${(title || 'MODULE').toUpperCase()} [WEBGL_VIEWPORT]`;
        }
        if (simExternal) {
            simExternal.href = safeUrl;
        }
        setSimLoaderState('loading', 'INITIALIZING WEBGL CONTEXT...');

        // Отключаем тяжелые размытия на фоне и открываем окно
        document.body.classList.add('sim-active');
        if (pageShell) pageShell.inert = true;
        simModal.classList.add('open');
        simModal.setAttribute('aria-hidden', 'false');
        simCloseBtn?.focus();

        // Загружаем игру после отрисовки окна, чтобы не блокировать UI-поток
        simRafId = requestAnimationFrame(() => {
            simRafId = 0;
            if (token !== simLoadToken || !simModal.classList.contains('open')) return;
            const isCrossOrigin = new URL(safeUrl).origin !== window.location.origin;
            simIframe.setAttribute(
                'sandbox',
                isCrossOrigin
                    ? 'allow-scripts allow-same-origin allow-pointer-lock'
                    : 'allow-scripts allow-pointer-lock'
            );
            simIframe.src = safeUrl;
            simLoadTimeoutId = window.setTimeout(() => {
                if (token !== simLoadToken || !simModal.classList.contains('open')) return;
                setSimLoaderState('error', 'TIMEOUT: Не удалось дождаться ответа от внешней симуляции (12с).', safeUrl);
            }, SIM_LOAD_TIMEOUT_MS);
        });
    }

    function closeSimulation() {
        if (!simModal) return;

        simLoadToken++;
        clearSimPending();

        simModal.classList.remove('open');
        simModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('sim-active');
        if (pageShell) pageShell.inert = false;
        if (simExternal) simExternal.href = '#';
        setSimLoaderState('hidden', '');

        // Полностью останавливаем WebGL-контекст и звуки внутри iframe
        if (simIframe) {
            simIframe.setAttribute('sandbox', 'allow-scripts allow-pointer-lock');
            simIframe.src = 'about:blank';
        }

        if (lastSimFocus && typeof lastSimFocus.focus === 'function') {
            lastSimFocus.focus();
        }
        lastSimFocus = null;
    }

    if (simIframe) {
        simIframe.addEventListener('load', () => {
            const currentSrc = simIframe.getAttribute('src') || '';
            if (!currentSrc || currentSrc === 'about:blank' || !simModal?.classList.contains('open')) return;
            clearSimPending();
            setSimLoaderState('hidden', '');
        });

        simIframe.addEventListener('error', () => {
            const currentSrc = simIframe.getAttribute('src') || '';
            if (!currentSrc || currentSrc === 'about:blank' || !simModal?.classList.contains('open')) return;
            clearSimPending();
            const fallback = validateSimUrl(simExternal?.getAttribute('href') || '') || '';
            setSimLoaderState('error', 'ERR_IFRAME_LOAD: Ошибка загрузки встроенной симуляции.', fallback);
        });
    }

    document.querySelectorAll('[data-sim-url]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const url = btn.getAttribute('data-sim-url');
            const title = btn.getAttribute('data-sim-title');
            openSimulation(url, title);
        });
    });

    if (simCloseBtn) {
        simCloseBtn.addEventListener('click', (e) => {
            e.preventDefault();
            closeSimulation();
        });
    }

    if (simModal) {
        simModal.addEventListener('click', (e) => {
            if (e.target === simModal) closeSimulation();
        });
    }

    // =========================================================
    // 2B. АРХИТЕКТУРНЫЕ ПАСПОРТА ПРОЕКТОВ (UNDER THE HOOD)
    // =========================================================
    const ARCH_PASSPORTS = {
        ai_m_os: {
            hex: '0x0201',
            badge: '0x0201 // OS_ARCHITECTURE_SPEC',
            subtitle: 'ARCH LINUX · SCHED_EXT · D-BUS · OLLAMA',
            launchType: 'aimos',
            launchLabel: '[▶ BOOT_OS]',
            defaultRepo: 'https://github.com/Mentolka1207/AI_M_OS',
            metrics: [
                { label: 'KERNEL_SCHED', value: 'sched_ext BPF / <1.2ms' },
                { label: 'IPC_FABRIC', value: 'D-Bus + Unix Sockets' },
                { label: 'DAEMON_CORE', value: 'Go 1.23 + Ollama' },
                { label: 'UI_COMPOSITOR', value: 'GNOME 50 Glass + C#' }
            ],
            layerMeta: [
                { ring: 'RING_0 // KERNEL', title: 'Linux 6.12 + sched_ext', chips: ['C', 'sched_ext', 'cgroupv2'] },
                { ring: 'SYSTEM_BUS // DAEMONS', title: 'Go Workers & D-Bus', chips: ['Go', 'D-Bus', 'Unix Socket'] },
                { ring: 'AI_RUNTIME // LOCAL_LLM', title: 'Ollama Context Engine', chips: ['Python', 'Ollama', 'GGUF'] },
                { ring: 'RING_3 // DESKTOP_UI', title: 'GNOME 50 Glass & C#', chips: ['GNOME 50', 'GTK4', 'C# / Avalonia'] }
            ],
            decisionMeta: [
                { id: '0xA1', primitives: 'C / eBPF / struct sched_ext_ops' },
                { id: '0xA2', primitives: 'Go goroutines / org.aimos.Scheduler' },
                { id: '0xA3', primitives: 'Python / Ollama REST / Context Cache' },
                { id: '0xA4', primitives: 'C# .NET / Avalonia UI / GNOME Shell 50' }
            ],
            schematic: [
                '┌──────────────────────────────────────────────────────────────────────┐',
                '│  USER SPACE (Ring 3)                                                 │',
                '│  [GNOME 50 Glass Shell] ◄── Wayland ──► [C# / Avalonia HUD Monitor]  │',
                '└──────────────▲───────────────────────────────────▲───────────────────┘',
                '               │ D-Bus Session/System              │ JSON-RPC / Pipe',
                '┌──────────────▼──────────────────┐   ┌────────────▼───────────────────┐',
                '│  AI & DAEMON PLANE (Go / Py)    │   │  LOCAL INFERENCE               │',
                '│  [aimos-schedd (Go)] ◄─ gRPC ───┼──►│  [Ollama Daemon :11434]        │',
                '└──────────────┬──────────────────┘   └────────────────────────────────┘',
                '               │ BPF syscall / sysfs',
                '┌──────────────▼───────────────────────────────────────────────────────┐',
                '│  KERNEL SPACE (Ring 0): Linux 6.12 + sched_ext (scx_aimos)           │',
                '│  [Task Enqueue] ─► [AI Priority Class] ─► [CPU Core Dispatch]        │',
                '└──────────────────────────────────────────────────────────────────────┘'
            ].join('\n'),
            ru: {
                title: 'AI_M_OS — Архитектура AI-Native ОС',
                summary: 'Многоуровневая операционная система на базе Arch Linux, где кастомный планировщик ядра динамически перераспределяет приоритеты CPU/I/O по сигналам от локального AI-контура и Go-демонов через системную шину D-Bus.',
                layerProtos: [
                    'eBPF / BPF maps, cgroups v2, динамические кванты времени',
                    'Сбор телеметрии CPU/RAM/GPU и трансляция политик в ядро',
                    'Локальный инференс, классификация нагрузки (Interactive / AI / Build)',
                    'Композитинг shell, системный HUD-монитор процессов и чат'
                ],
                decisions: [
                    { title: 'Планировщик в eBPF (sched_ext)', detail: 'Политика планирования вынесена в загружаемый BPF-модуль без пересборки монолитного ядра: интерактивный поток GUI и локальный инференс получают приоритетные временные кванты.' },
                    { title: 'Асинхронные Go-демоны + D-Bus', detail: 'Системный супервизор на Go собирает метрики `/proc` и события cgroups с минимальным оверхедом и публикует изменения профиля по шине D-Bus для UI и сервисов.' },
                    { title: 'Автономный локальный LLM-контур', detail: 'Анализ контекста задач (компиляция, IDE, инференс) выполняется локально через Ollama без отправки системной телеметрии и приватных данных в облако.' },
                    { title: 'Монитор на C# (Avalonia) & Glass UI', detail: 'Кросс-графический диагностический HUD на C# и Avalonia отображает загрузку ядер, IPC-сигналы и позволяет переключать режимы планировщика в один клик.' }
                ]
            },
            uk: {
                title: 'AI_M_OS — Архітектура AI-Native ОС',
                summary: 'Багаторівнева операційна система на базі Arch Linux, де власний планувальник ядра динамічно перерозподіляє пріоритети CPU/I/O за сигналами від локального AI-контуру та Go-демонів через системну шину D-Bus.',
                layerProtos: [
                    'eBPF / BPF maps, cgroups v2, динамічні кванти часу',
                    'Збір телеметрії CPU/RAM/GPU та трансляція політик у ядро',
                    'Локальний інференс, класифікація навантаження (Interactive / AI / Build)',
                    'Композитинг shell, системний HUD-монітор процесів і чат'
                ],
                decisions: [
                    { title: 'Планувальник в eBPF (sched_ext)', detail: 'Політика планування винесена у завантажуваний BPF-модуль без перезбірки монолітного ядра: інтерактивний потік GUI та локальний інференс отримують пріоритетні кванти часу.' },
                    { title: 'Асинхронні Go-демони + D-Bus', detail: 'Системний супервізор на Go збирає метрики `/proc` і події cgroups із мінімальним оверхедом та публікує зміни профілю шиною D-Bus для UI й сервісів.' },
                    { title: 'Автономний локальний LLM-контур', detail: 'Аналіз контексту завдань (компіляція, IDE, інференс) виконується локально через Ollama без передачі системної телеметрії та приватних даних у хмару.' },
                    { title: 'Монітор на C# (Avalonia) & Glass UI', detail: 'Діагностичний HUD на C# та Avalonia відображає завантаження ядер, IPC-сигнали й дозволяє перемикати режими планувальника в один клік.' }
                ]
            },
            en: {
                title: 'AI_M_OS — AI-Native OS Architecture',
                summary: 'Layered operating system built on Arch Linux where a custom kernel scheduler dynamically tunes CPU/I/O priorities from local AI workload classification and Go system daemons over D-Bus.',
                layerProtos: [
                    'eBPF / BPF maps, cgroups v2, dynamic timeslices',
                    'CPU/RAM/GPU telemetry collection & policy dispatch',
                    'Local inference classifying Interactive / AI / Build load',
                    'Desktop compositor, HUD process monitor & assistant UI'
                ],
                decisions: [
                    { title: 'eBPF Kernel Scheduler (sched_ext)', detail: 'Scheduling policy runs as a loadable BPF program without patching core kernel files, giving interactive desktop frames and AI workers dedicated slices.' },
                    { title: 'Async Go Daemons over D-Bus', detail: 'A lightweight Go supervisor samples `/proc` and cgroup events with minimal overhead and broadcasts scheduler profile transitions via D-Bus signals.' },
                    { title: 'Privacy-First Local LLM Loop', detail: 'Active task context (compilation, IDE, inference) is classified locally via Ollama so no telemetry or command buffers leave the machine.' },
                    { title: 'C# Avalonia HUD & Glass Shell', detail: 'Cross-toolkit telemetry monitor exposes per-core graphs, D-Bus traffic inspection, and one-click scheduler policy switching.' }
                ]
            }
        },
        mls: {
            hex: '0x0202',
            badge: '0x0202 // DISTRO_BUILD_SPEC',
            subtitle: 'ARTIX LINUX · RUNIT INIT · XFCE · CALAMARES',
            launchType: null,
            launchLabel: '',
            defaultRepo: 'https://github.com/Mentolka1207/MLS',
            metrics: [
                { label: 'INIT_SYSTEM', value: 'runit PID 1 (stages 1-3)' },
                { label: 'MEM_FOOTPRINT', value: '~280 MB Cold Boot' },
                { label: 'ROOTFS_BUILD', value: 'artools + squashfs-zstd' },
                { label: 'APP_DELIVERY', value: 'Pacman + Flatpak + Calamares' }
            ],
            layerMeta: [
                { ring: 'STAGE_0 // BOOTLOADER', title: 'GRUB2 / Early KMS', chips: ['mkinitcpio', 'overlayfs', 'zstd'] },
                { ring: 'PID_1 // SUPERVISION', title: 'runit (3-Stage Init)', chips: ['runit', 'runsv', 'elogind'] },
                { ring: 'DESKTOP // LIGHTWEIGHT', title: 'XFCE + PipeWire', chips: ['XFCE', 'Xfwm4', 'PipeWire'] },
                { ring: 'PKG // DEPLOYMENT', title: 'Calamares + Flatpak', chips: ['artools', 'Calamares', 'Flatpak'] }
            ],
            decisionMeta: [
                { id: '0xB1', primitives: '/etc/runit/1 · runsvdir · elogind' },
                { id: '0xB2', primitives: 'buildiso -p mls · zstd -Xcompression-level' },
                { id: '0xB3', primitives: 'pacman + Flatpak sandbox' },
                { id: '0xB4', primitives: 'Calamares QML + Artix unpackfs' }
            ],
            schematic: [
                '┌────────────────────────── BUILD PIPELINE ────────────────────────────┐',
                '│  [YAML Profile / Pkglist] ─► [artools buildiso] ─► [SquashFS + zstd] │',
                '└──────────────────────────────────────────────────────────────┬───────┘',
                '                                                               ▼ Live ISO',
                '┌──────────────────────────────────────────────────────────────────────┐',
                '│  BOOT & INIT: [Stage 1 Boot] ─► [Stage 2 runsvdir] ─► [Stage 3 Halt] │',
                '│  Services:     dbus · NetworkManager · PipeWire · lightdm            │',
                '└──────────────────────────────┬───────────────────────────────────────┘',
                '                               ▼ Desktop / Installer',
                '┌──────────────────────────────┴──────────────────┐  ┌─────────────────┐',
                '│  CORE SYSTEM (Pacman / Artix Repos)             │  │  SANDBOX APPS   │',
                '│  [XFCE Shell] + [Base Toolchain] + [Calamares]  │  │  [Flatpak + XDG]│',
                '└─────────────────────────────────────────────────┘  └─────────────────┘'
            ].join('\n'),
            ru: {
                title: 'MLS (Mentolka Linux System) — Архитектура дистрибутива',
                summary: 'Минималистичный rolling-дистрибутив без systemd на базе Artix + runit с воспроизводимым пайплайном сборки Live ISO (`artools` + `zstd`), лёгким окружением XFCE и песочницей приложений через Flatpak.',
                layerProtos: [
                    'Initramfs + SquashFS overlayfs для Live-сессии',
                    'Дерево сервисов `/etc/runit/runsvdir`, быстрый параллельный старт',
                    'Облегчённая графическая сессия без тяжёлых фоновых демонов',
                    'Чистая база Arch/Artix в rootfs, пользовательский софт в Flatpak'
                ],
                decisions: [
                    { title: 'Инициализация runit вместо systemd', detail: 'Трёхэтапный цикл загрузки (`stage 1/2/3`) и лаконичные shell-скрипты сервисов снижают потребление RAM при старте и ускоряют загрузку.' },
                    { title: 'Воспроизводимая сборка через artools', detail: 'Декларативные списки пакетов и `rootfs` оверлеи упаковываются в `squashfs` со сжатием `zstd`, сокращая размер ISO и время декомпрессии.' },
                    { title: 'Разделение базы и пользовательского ПО', detail: 'Системные пакеты управляются через `pacman`, а десктопные приложения вынесены в Flatpak + `xdg-desktop-portal` для изоляции зависимостей.' },
                    { title: 'Автоматизированная установка Calamares', detail: 'Модульный сценарий разметки дисков (`btrfs`/`ext4`), настройки локалей, пользователей и пост-установочной активации runit-сервисов.' }
                ]
            },
            uk: {
                title: 'MLS (Mentolka Linux System) — Архітектура дистрибутива',
                summary: 'Мінімалістичний rolling-дистрибутив без systemd на базі Artix + runit із відтворюваним пайплайном збірки Live ISO (`artools` + `zstd`), легким середовищем XFCE та ізоляцією застосунків через Flatpak.',
                layerProtos: [
                    'Initramfs + SquashFS overlayfs для Live-сесії',
                    'Дерево сервісів `/etc/runit/runsvdir`, швидкий паралельний старт',
                    'Полегшена графічна сесія без важких фонових демонів',
                    'Чиста база Arch/Artix у rootfs, користувацький софт у Flatpak'
                ],
                decisions: [
                    { title: 'Ініціалізація runit замість systemd', detail: 'Триетапний цикл завантаження (`stage 1/2/3`) та лаконічні shell-скрипти сервісів зменшують споживання RAM на старті й прискорюють завантаження.' },
                    { title: 'Відтворювана збірка через artools', detail: 'Декларативні списки пакетів і `rootfs` оверлеї пакуються в `squashfs` зі стисненням `zstd`, зменшуючи розмір ISO та час декомпресії.' },
                    { title: 'Розділення бази та прикладного ПЗ', detail: 'Системні пакети керуються через `pacman`, а десктопні застосунки винесені у Flatpak + `xdg-desktop-portal` для ізоляції залежностей.' },
                    { title: 'Автоматизований інсталятор Calamares', detail: 'Модульний сценарій розмітки дисків (`btrfs`/`ext4`), налаштування локалей, користувачів та активації runit-сервісів після встановлення.' }
                ]
            },
            en: {
                title: 'MLS (Mentolka Linux System) — Distro Architecture',
                summary: 'Minimalist systemd-free rolling distribution built on Artix + runit with a reproducible Live ISO pipeline (`artools` + `zstd`), lightweight XFCE desktop, and Flatpak application sandboxing.',
                layerProtos: [
                    'Initramfs + SquashFS overlayfs for Live boot',
                    'Service tree `/etc/runit/runsvdir`, fast parallel startup',
                    'Lean desktop session without heavy background daemons',
                    'Clean Artix/Arch base rootfs, sandboxed GUI apps in Flatpak'
                ],
                decisions: [
                    { title: 'runit Supervision Over systemd', detail: 'Three-stage boot lifecycle (`stage 1/2/3`) with concise shell scripts minimizes idle RAM usage and delivers deterministic boot speed.' },
                    { title: 'Reproducible artools + zstd ISO', detail: 'Declarative package manifests and rootfs overlays compress into `squashfs` with `zstd`, keeping ISO size small and Live decompression fast.' },
                    { title: 'Immutable Base + Flatpak Split', detail: 'Core OS packages remain slim under `pacman` while user-facing desktop applications run isolated via Flatpak and `xdg-desktop-portal`.' },
                    { title: 'Automated Calamares Installer', detail: 'Modular workflow configures `btrfs`/`ext4` partitioning, locales, user accounts, and enables runit service symlinks post-install.' }
                ]
            }
        },
        'my-web-rts': {
            hex: '0x0203',
            badge: '0x0203 // GAME_ENGINE_SPEC',
            subtitle: 'THREE.JS · FLOW FIELDS · A* · HIERARCHICAL FSM',
            launchType: 'sim',
            launchLabel: '[▶ RUN_SIM]',
            defaultRepo: 'https://github.com/Mentolka1207/my-web-rts',
            metrics: [
                { label: 'PATHFINDING', value: 'Flow Fields + A* Grid' },
                { label: 'UNIT_BRAIN', value: 'Hierarchical FSM' },
                { label: 'WEBGL_PIPE', value: 'Three.js / WebGL2' },
                { label: 'TICK_BUDGET', value: '60 FPS / 16.6ms' }
            ],
            layerMeta: [
                { ring: 'INPUT // COMMAND', title: 'Raycaster & Box Select', chips: ['Raycaster', 'Frustum', 'Orders'] },
                { ring: 'NAV // SOLVER', title: 'Flow Fields & A*', chips: ['Flow Field', 'A*', 'Spatial Hash'] },
                { ring: 'SIM // AI_TICK', title: 'Squads & Enemy FSM', chips: ['FSM', 'Steering', 'Formations'] },
                { ring: 'RENDER // GPU', title: 'Three.js Viewport', chips: ['Three.js', 'WebGL', 'rAF Loop'] }
            ],
            decisionMeta: [
                { id: '0xC1', primitives: 'CostMap · IntegrationField · Vector2D' },
                { id: '0xC2', primitives: 'Steering Forces · Cohesion / Separation' },
                { id: '0xC3', primitives: 'FSM State Transition · Spatial Grid' },
                { id: '0xC4', primitives: 'Three.js WebGLRenderer · Delta Clamping' }
            ],
            schematic: [
                '┌────────────────────────── GAME TICK (16.6ms) ─────────────────────────┐',
                '│  [Player Input / Camera] ──► [Raycaster ─► Tactical Order Queue]      │',
                '└──────────────────────────────────────────────────────────────┬────────┘',
                '                                                               ▼',
                '┌──────────────────────────────────────────────────────────────────────┐',
                '│  NAVIGATION: [Cost Grid] ─► [Integration BFS] ─► [Flow Vector Field] │',
                '│              └─► [A* Fallback for Isolated Choke Points]             │',
                '└──────────────────────────────┬───────────────────────────────────────┘',
                '                               ▼ per-unit steering + separation',
                '┌─────────────────────────────────────────────┐   ┌────────────────────┐',
                '│  TACTICAL AI & FSM                          │   │  WEBGL RENDERER    │',
                '│  [Squad Slot Offset] ◄─► [Wave Director FSM]├──►│  [Three.js Scene]  │',
                '└─────────────────────────────────────────────┘   └────────────────────┘'
            ].join('\n'),
            ru: {
                title: 'my-web-rts — Архитектура 3D RTS движка',
                summary: 'Браузерный 3D RTS-движок в реальном времени на Three.js / WebGL с векторными полями потоков (Flow Fields) и A* для сотен юнитов, формациями отрядов и конечным автоматом (FSM) вражеских волн.',
                layerProtos: [
                    'Проекция курсора на 3D-террейн, выделение отрядов и приказы',
                    'Cost Grid -> BFS Integration Field -> Vector Flow Field',
                    'Формации, локальное избегание и фазы волн (Idle/Seek/Attack)',
                    'Отрисовка ландшафта, снарядов, частиц и HUD-телеметрии'
                ],
                decisions: [
                    { title: 'Flow Fields + A* для сотен юнитов', detail: 'Вместо расчёта отдельного A* для каждого бойца карта интеграции строится один раз для общей цели отряда, что даёт O(1) выбор направления на юнит.' },
                    { title: 'Формации и Boids-сепарация', detail: 'Отряды вычисляют целевые слоты строя вокруг точки клика, а локальные силы отталкивания предотвращают наложение моделей в узких проходах.' },
                    { title: 'Конечный автомат (FSM) волн и боёвки', detail: 'Юниты и AI-волны переключаются между состояниями (`PATROL`, `APPROACH`, `ENGAGE`, `RETREAT`) с поиском ближайших целей через пространственную сетку.' },
                    { title: 'Оптимизированный цикл Three.js', detail: 'Фиксированный delta-time шаг симуляции отделён от визуального кадра, переиспользуются геометрии и материалы без лишних аллокаций GC.' }
                ]
            },
            uk: {
                title: 'my-web-rts — Архітектура 3D RTS рушія',
                summary: 'Браузерний 3D RTS-рушій реального часу на Three.js / WebGL із векторними полями потоків (Flow Fields) і A* для сотень юнітів, формаціями загонів та скінченним автоматом (FSM) ворожих хвиль.',
                layerProtos: [
                    'Проєкція курсора на 3D-террейн, виділення загонів і накази',
                    'Cost Grid -> BFS Integration Field -> Vector Flow Field',
                    'Формації, локальне уникнення зіткнень та фази хвиль (Idle/Seek/Attack)',
                    'Рендеринг ландшафту, снарядів, частинок і HUD-телеметрії'
                ],
                decisions: [
                    { title: 'Flow Fields + A* для сотень юнітів', detail: 'Замість розрахунку окремого A* для кожного бійця мапа інтеграції будується один раз для спільної цілі загону, що дає O(1) вибір напрямку на юніт.' },
                    { title: 'Формації та Boids-сепарація', detail: 'Загони обчислюють цільові слоти строю навколо точки кліку, а локальні сили відштовхування запобігають накладанню моделей у вузьких проходах.' },
                    { title: 'Скінченний автомат (FSM) хвиль і бою', detail: 'Юніти та AI-хвилі перемикаються між станами (`PATROL`, `APPROACH`, `ENGAGE`, `RETREAT`) із пошуком найближчих цілей через просторову сітку.' },
                    { title: 'Оптимізований цикл Three.js', detail: 'Фіксований delta-time крок симуляції відокремлений від візуального кадру, перевикористовуються геометрії та матеріали без зайвих алокацій GC.' }
                ]
            },
            en: {
                title: 'my-web-rts — 3D RTS Engine Architecture',
                summary: 'Real-time browser 3D RTS engine powered by Three.js / WebGL with shared Flow Field + A* navigation for hundreds of units, dynamic squad formations, and hierarchical FSM enemy wave AI.',
                layerProtos: [
                    'Terrain cursor projection, frustum unit selection & order queue',
                    'Cost Grid -> BFS Integration Field -> Vector Flow Field',
                    'Squad slot formations, boid separation & wave FSM states',
                    'Batched terrain, units, projectiles, particles & HUD telemetry'
                ],
                decisions: [
                    { title: 'Shared Flow Fields + A* Grid', detail: 'Instead of computing per-unit A* paths, a single BFS integration pass generates a shared vector field per target, giving O(1) steering lookups.' },
                    { title: 'Squad Formations & Local Avoidance', detail: 'Units steer toward computed formation slots around the destination while boid separation forces prevent clumping in narrow bottlenecks.' },
                    { title: 'Hierarchical Combat & Wave FSM', detail: 'Each unit and wave spawner transitions cleanly through `PATROL`, `APPROACH`, `ENGAGE`, and `RETREAT` using spatial grid target queries.' },
                    { title: 'Stable 60 FPS Three.js Render Loop', detail: 'Clamped delta-time simulation decouples AI ticks from frame drops and reuses geometries/materials to avoid GC pauses.' }
                ]
            }
        }
    };

    function resolveArchKey(query) {
        if (!query) return null;
        const normalized = String(query).trim().toLowerCase();
        if (ARCH_PASSPORTS[normalized]) return normalized;
        if (['aimos', 'os', '0x0201'].includes(normalized)) return 'ai_m_os';
        if (['mls', 'distro', '0x0202'].includes(normalized)) return 'mls';
        if (['rts', 'web-rts', '0x0203'].includes(normalized)) return 'my-web-rts';
        return projectsRegistry?.find?.(p =>
            p.archKey && (p.slug === normalized || p.title.toLowerCase() === normalized || p.hex.toLowerCase() === normalized)
        )?.archKey || null;
    }

    function renderArchModal(archKey) {
        const entry = ARCH_PASSPORTS[archKey];
        if (!entry || !archModalBody) return;
        activeArchKey = archKey;

        const dict = I18N[currentLang] || I18N.ru;
        const spec = entry[currentLang] || entry.ru;
        const proj = projectsRegistry?.find?.(p => p.archKey === archKey);

        if (archModalTitle) {
            archModalTitle.textContent = `${entry.hex} // ${archKey.toUpperCase()} [UNDER_THE_HOOD]`;
        }
        if (archRepoLink) {
            archRepoLink.href = proj?.url || entry.defaultRepo;
        }
        if (archLaunchBtn) {
            if (entry.launchType && entry.launchLabel) {
                archLaunchBtn.hidden = false;
                archLaunchBtn.textContent = entry.launchLabel;
                archLaunchBtn.setAttribute('data-launch-arch', archKey);
            } else {
                archLaunchBtn.hidden = true;
                archLaunchBtn.removeAttribute('data-launch-arch');
            }
        }

        archTabButtons.forEach(tab => {
            const isActive = tab.getAttribute('data-arch-tab') === archKey;
            tab.classList.toggle('active', isActive);
            tab.setAttribute('aria-selected', String(isActive));
        });

        const metricsHtml = entry.metrics.map(m => `
            <div class="arch-metric-box">
                <span class="arch-metric-label">${escapeHtml(m.label)}</span>
                <span class="arch-metric-val">${escapeHtml(m.value)}</span>
            </div>
        `).join('');

        const layersHtml = entry.layerMeta.map((meta, idx) => {
            const chipsHtml = meta.chips.map(c => `<span class="arch-mini-chip">${escapeHtml(c)}</span>`).join('');
            const proto = spec.layerProtos[idx] || '';
            const arrow = idx < entry.layerMeta.length - 1 ? `<div class="arch-layer-arrow" aria-hidden="true">&#10140;</div>` : '';
            return `
                <div class="arch-layer-card">
                    <span class="arch-layer-ring">${escapeHtml(meta.ring)}</span>
                    <div class="arch-layer-title">${escapeHtml(meta.title)}</div>
                    <div class="arch-layer-proto">${escapeHtml(proto)}</div>
                    <div class="arch-layer-chips">${chipsHtml}</div>
                </div>
                ${arrow}
            `;
        }).join('');

        const decisionsHtml = entry.decisionMeta.map((meta, idx) => {
            const d = spec.decisions[idx] || { title: '', detail: '' };
            return `
                <article class="arch-decision-card">
                    <div class="arch-decision-head">
                        <span class="arch-decision-id">${escapeHtml(meta.id)}</span>
                        <h4>${escapeHtml(d.title)}</h4>
                    </div>
                    <p>${escapeHtml(d.detail)}</p>
                    <div class="arch-decision-primitives"><code>${escapeHtml(meta.primitives)}</code></div>
                </article>
            `;
        }).join('');

        archModalBody.innerHTML = `
            <section class="arch-hero-banner">
                <div class="arch-hero-top">
                    <span class="arch-hero-badge">${escapeHtml(entry.badge)}</span>
                    <span class="arch-hero-subtitle">${escapeHtml(entry.subtitle)}</span>
                </div>
                <h3>${escapeHtml(spec.title)}</h3>
                <p>${escapeHtml(spec.summary)}</p>
            </section>

            <section class="arch-metrics-grid" aria-label="Architecture Telemetry">
                ${metricsHtml}
            </section>

            <div class="arch-section-label">${escapeHtml(dict['arch.sec.topology'] || '0xT0 // TOPOLOGY')}</div>
            <section class="arch-pipeline">
                ${layersHtml}
            </section>

            <div class="arch-section-label">${escapeHtml(dict['arch.sec.schematic'] || '0xS0 // SCHEMATIC')}</div>
            <pre class="arch-schematic-box">${escapeHtml(entry.schematic)}</pre>

            <div class="arch-section-label">${escapeHtml(dict['arch.sec.decisions'] || '0xD0 // DECISIONS')}</div>
            <section class="arch-decisions-grid">
                ${decisionsHtml}
            </section>
        `;
        archModalBody.scrollTop = 0;
    }

    function openArchModal(archKey) {
        const resolved = resolveArchKey(archKey);
        if (!resolved || !archModal) return false;

        if (simModal?.classList.contains('open')) {
            closeSimulation();
        }
        if (!archModal.classList.contains('open')) {
            lastArchFocus = document.activeElement;
        }

        renderArchModal(resolved);
        document.body.classList.add('arch-active');
        if (pageShell) pageShell.inert = true;
        archModal.classList.add('open');
        archModal.setAttribute('aria-hidden', 'false');
        archCloseBtn?.focus();
        return true;
    }

    function closeArchModal() {
        if (!archModal) return;
        archModal.classList.remove('open');
        archModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('arch-active');
        if (pageShell) pageShell.inert = false;

        if (lastArchFocus && typeof lastArchFocus.focus === 'function') {
            lastArchFocus.focus();
        }
        lastArchFocus = null;
    }

    document.querySelectorAll('[data-arch-open]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openArchModal(btn.getAttribute('data-arch-open'));
        });
    });

    archTabButtons.forEach(tab => {
        tab.addEventListener('click', () => {
            const key = tab.getAttribute('data-arch-tab');
            if (key) renderArchModal(key);
        });
    });

    if (archLaunchBtn) {
        archLaunchBtn.addEventListener('click', () => {
            const key = archLaunchBtn.getAttribute('data-launch-arch');
            const entry = key ? ARCH_PASSPORTS[key] : null;
            if (!entry) return;
            closeArchModal();
            if (entry.launchType === 'aimos') {
                window.AimOs?.boot();
            } else if (entry.launchType === 'sim') {
                const proj = projectsRegistry?.find?.(p => p.archKey === key);
                if (proj?.demoUrl) openSimulation(proj.demoUrl, proj.title);
            }
        });
    }

    if (archCloseBtn) {
        archCloseBtn.addEventListener('click', (e) => {
            e.preventDefault();
            closeArchModal();
        });
    }

    if (archModal) {
        archModal.addEventListener('click', (e) => {
            if (e.target === archModal) closeArchModal();
        });
    }

    // =========================================================
    // 3. РЕЕСТР ПРОЕКТОВ И ЖИВЫЕ ДАННЫЕ GITHUB
    // =========================================================
    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function makeSlug(title) {
        return (title || '')
            .toLowerCase()
            .replace(/\s*\([^)]*\)/g, '')
            .trim()
            .replace(/[^a-z0-9а-яё._-]+/gi, '-')
            .replace(/^-+|-+$/g, '');
    }

    const GITHUB_SYNC_CACHE_KEY = 'github_live_sync_v1';
    const GITHUB_SYNC_TTL_MS = 10 * 60 * 1000;

    function readProjectsFromDom() {
        return Array.from(document.querySelectorAll('.project-glass-card')).map(card => {
            const title = card.getAttribute('data-proj-title') || card.querySelector('h3')?.textContent?.trim() || '';
            const hex = card.getAttribute('data-proj-hex') || '';
            const url = card.getAttribute('data-proj-url') || card.querySelector('.source-link')?.getAttribute('href') || '';
            const demoUrl = card.getAttribute('data-proj-demo') || '';
            const archKey = card.getAttribute('data-proj-arch') || '';
            const stars = parseInt(card.getAttribute('data-proj-stars') || '0', 10) || 0;
            const stack = card.getAttribute('data-proj-stack') || '';
            const desc = card.getAttribute('data-proj-desc') || '';
            const isFeatured = card.classList.contains('card-featured');
            const slug = makeSlug(title);
            return { hex, title, slug, url, demoUrl, archKey, stars, stack, desc, isFeatured };
        });
    }

    // Реестр проектов из DOM (синхронизируется после клиентского обновления с GitHub API)
    let projectsRegistry = readProjectsFromDom();
    projectsInitialized = true;

    function syncProjectsRegistry() {
        projectsRegistry = readProjectsFromDom();
    }

    // Реестр внешних I/O портов (соцсети) из DOM
    const ioPortsRegistry = {};
    document.querySelectorAll('.io-port-card').forEach(link => {
        const href = link.getAttribute('href');
        const platform = (link.getAttribute('data-io-platform')
            || link.querySelector('.port-protocol')?.textContent?.replace(/^PORT\s*\/\/\s*/i, '')
            || '').trim().toLowerCase();
        if (platform && href) {
            ioPortsRegistry[platform] = href;
        }
    });

    function applyGitHubTelemetryToDom(payload) {
        if (!payload) return;

        document.querySelectorAll('.telemetry-registers .reg-box').forEach(box => {
            const addr = box.querySelector('.reg-addr')?.textContent || '';
            const valEl = box.querySelector('.reg-val');
            if (!valEl) return;
            if (addr.includes('STARS') && typeof payload.totalStars === 'number') {
                valEl.textContent = `⭐ ${payload.totalStars}`;
            } else if (addr.includes('FOLLOWERS') && typeof payload.followers === 'number') {
                valEl.textContent = `👥 ${payload.followers}`;
            } else if (addr.includes('PUBLIC_REPOS') && typeof payload.publicRepos === 'number') {
                valEl.textContent = `📦 ${payload.publicRepos}`;
            }
        });

        const reposMap = payload.reposByName || {};
        document.querySelectorAll('.project-glass-card').forEach(card => {
            const url = card.getAttribute('data-proj-url') || '';
            const repoSlug = url.split('/').filter(Boolean).pop()?.toLowerCase() || '';
            const titleSlug = makeSlug(card.getAttribute('data-proj-title') || '');
            const repoData = reposMap[repoSlug] || reposMap[titleSlug];
            if (!repoData) return;

            if (typeof repoData.stars === 'number') {
                card.setAttribute('data-proj-stars', String(repoData.stars));
                const starsEl = card.querySelector('.telemetry-mini [title="Stars"]');
                if (starsEl) starsEl.textContent = `★ ${repoData.stars}`;
            }
            if (repoData.updatedDate) {
                const syncEl = card.querySelector('.telemetry-mini .sync-date');
                if (syncEl) syncEl.textContent = `SYNC: ${repoData.updatedDate}`;
            }
        });

        syncProjectsRegistry();
    }

    async function syncGitHubTelemetryAsync() {
        const cachedRaw = safeGetStorage(GITHUB_SYNC_CACHE_KEY, window.sessionStorage);
        if (cachedRaw) {
            try {
                const cached = JSON.parse(cachedRaw);
                if (cached && (Date.now() - cached.fetchedAt) < GITHUB_SYNC_TTL_MS) {
                    applyGitHubTelemetryToDom(cached);
                    return;
                }
            } catch { /* поврежденный кэш игнорируем */ }
        }

        const githubUrl = ioPortsRegistry.github || '';
        const handleMatch = githubUrl.match(/github\.com\/([^/?#]+)/i);
        const handle = handleMatch ? handleMatch[1] : 'Mentolka1207';
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timerId = controller ? window.setTimeout(() => controller.abort(), 5000) : 0;

        try {
            const headers = { Accept: 'application/vnd.github.v3+json' };
            const opts = controller ? { headers, signal: controller.signal } : { headers };
            const [userRes, reposRes] = await Promise.all([
                fetch(`https://api.github.com/users/${encodeURIComponent(handle)}`, opts),
                fetch(`https://api.github.com/users/${encodeURIComponent(handle)}/repos?per_page=100&sort=updated`, opts)
            ]);
            if (!userRes.ok || !reposRes.ok) return;

            const [user, repos] = await Promise.all([userRes.json(), reposRes.json()]);
            if (!Array.isArray(repos)) return;

            const reposByName = {};
            let totalStars = 0;
            repos.forEach(r => {
                if (!r || !r.name) return;
                const stars = Number(r.stargazers_count) || 0;
                totalStars += stars;
                reposByName[String(r.name).toLowerCase()] = {
                    stars,
                    updatedDate: String(r.pushed_at || r.updated_at || '').slice(0, 10)
                };
            });

            const payload = {
                fetchedAt: Date.now(),
                followers: Number(user?.followers) || 0,
                publicRepos: Number(user?.public_repos) || 0,
                totalStars,
                reposByName
            };
            safeSetStorage(GITHUB_SYNC_CACHE_KEY, JSON.stringify(payload), window.sessionStorage);
            applyGitHubTelemetryToDom(payload);
        } catch {
            // Офлайн, таймаут или лимит API: оставляем данные из HTML и локальный реестр
        } finally {
            if (timerId) clearTimeout(timerId);
        }
    }

    const storedLang = normalizeLang(safeGetStorage('datasheet_lang'));
    const domLang = normalizeLang(document.documentElement.getAttribute('data-lang'));
    const initialLang = VALID_LANGS.includes(storedLang)
        ? storedLang
        : (VALID_LANGS.includes(domLang) ? domLang : 'ru');
    applyLanguage(initialLang);

    syncGitHubTelemetryAsync();

    function handleDialogKeydown(e, dialogEl, closeFn) {
        if (e.key === 'Escape') {
            e.preventDefault();
            closeFn();
        } else if (e.key === 'Tab') {
            const focusables = getFocusableElements(dialogEl);
            if (!focusables.length) {
                e.preventDefault();
                return;
            }
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && (document.activeElement === first || !dialogEl.contains(document.activeElement))) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && (document.activeElement === last || !dialogEl.contains(document.activeElement))) {
                e.preventDefault();
                first.focus();
            }
        }
    }

    // Глобальные горячие клавиши: фокус-трэп модальных окон и Escape
    document.addEventListener('keydown', (e) => {
        if (simModal?.classList.contains('open')) {
            handleDialogKeydown(e, simModal, closeSimulation);
            return;
        }
        if (archModal?.classList.contains('open')) {
            handleDialogKeydown(e, archModal, closeArchModal);
        }
    });
});