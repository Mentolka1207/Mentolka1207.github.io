/* =========================================================
   AI_M_OS — ИНТЕРАКТИВНОЕ ПРЕВЬЮ РАБОЧЕГО СТОЛА (GNOME 50 GLASS)
   ---------------------------------------------------------
   Веб-симуляция интерфейса: метрики, сервисы и ответы ассистента
   генерируются в браузере. DOM создаётся лениво при первом запуске.
   Публичный API: window.AimOs.boot(), window.AimOs.shutdown()
   ========================================================= */
(() => {
    'use strict';

    // =========================================================
    // 1. КОНТЕНТ (редактируйте под реальный AI_M_OS)
    // =========================================================
    const CONFIG = {
        user: 'mentolka',
        hostname: 'aimos-pcb',
        kernel: '6.12.1-aimos',
        coreCount: 8,
        memTotalGiB: 32,
        aiModel: 'llama3.2:3b',
        repoUrl: 'https://github.com/Mentolka1207/AI_M_OS'
    };

    const SCHED_MODES = {
        balanced: {
            label: 'BALANCED', title: 'Сбалансированный',
            policy: 'EEVDF + AI-подсказки', slice: '4 ms', preempt: 'voluntary',
            affinity: 'все ядра', governor: 'schedutil',
            baseLoad: 0.30, spread: 0.16, freq: 3.4, memGiB: 9.5,
            desc: 'Режим по умолчанию: ровное распределение задач между ядрами.'
        },
        latency: {
            label: 'LOW_LATENCY', title: 'Низкая задержка',
            policy: 'interactive boost', slice: '1 ms', preempt: 'full',
            affinity: 'UI → ядра 0–1', governor: 'performance',
            baseLoad: 0.42, spread: 0.30, freq: 4.8, memGiB: 11.2,
            desc: 'Приоритет интерфейсу, вводу и рендеру: короткие кванты и быстрое вытеснение.'
        },
        ai: {
            label: 'AI_INFERENCE', title: 'ИИ-инференс',
            policy: 'batch + NUMA-aware', slice: '12 ms', preempt: 'none',
            affinity: 'ollama → ядра 0–3', governor: 'performance',
            baseLoad: 0.60, spread: 0.10, freq: 4.2, memGiB: 21.4,
            desc: 'Потоки локальной LLM закреплены за ядрами 0–3: минимум миграций и переключений.'
        },
        powersave: {
            label: 'POWER_SAVE', title: 'Энергосбережение',
            policy: 'EAS + idle injection', slice: '8 ms', preempt: 'voluntary',
            affinity: 'упаковка на 2 ядра', governor: 'powersave',
            baseLoad: 0.12, spread: 0.07, freq: 1.6, memGiB: 7.1,
            desc: 'Задачи упаковываются на меньшее число ядер, остальные уходят в глубокий сон.'
        }
    };

    // Веса — доля CPU процесса в каждом профиле планировщика
    const PROCESSES = [
        { pid: 1, name: 'systemd', mem: 0.02, weight: { balanced: 1, latency: 1, ai: 1, powersave: 1 } },
        { pid: 412, name: 'dbus-daemon', mem: 0.01, weight: { balanced: 3, latency: 3, ai: 2, powersave: 2 } },
        { pid: 733, name: 'aimos-telemetryd', mem: 0.04, weight: { balanced: 4, latency: 4, ai: 3, powersave: 3 } },
        { pid: 741, name: 'aimos-schedctl', mem: 0.03, weight: { balanced: 3, latency: 5, ai: 3, powersave: 2 } },
        { pid: 1024, name: 'gnome-shell', mem: 0.62, weight: { balanced: 16, latency: 28, ai: 7, powersave: 10 } },
        { pid: 1310, name: 'AiMos.Monitor', mem: 0.18, weight: { balanced: 6, latency: 6, ai: 4, powersave: 4 } },
        { pid: 2048, name: 'ollama runner', mem: 2.1, memByMode: { ai: 12.8 }, weight: { balanced: 6, latency: 3, ai: 72, powersave: 2 } },
        { pid: 2210, name: 'firefox', mem: 1.4, weight: { balanced: 20, latency: 18, ai: 5, powersave: 8 } }
    ];

    const SERVICES = [
        { id: 'schedctl', name: 'aimos-schedctl', lang: 'Go', desc: 'профили планировщика' },
        { id: 'telemetryd', name: 'aimos-telemetryd', lang: 'Go', desc: 'метрики → D-Bus' },
        { id: 'agentd', name: 'aimos-agentd', lang: 'Go', desc: 'мост D-Bus ↔ Ollama' },
        { id: 'ollama', name: 'ollama', lang: 'Go', desc: 'локальный LLM-рантайм' },
        { id: 'monitor', name: 'AiMos.Monitor', lang: 'C#', desc: 'системный монитор (Avalonia)' },
        { id: 'dbus', name: 'dbus-daemon', lang: 'C', desc: 'системная шина сообщений' }
    ];

    const BOOT_LINES = [
        ['OK', `Loaded kernel ${CONFIG.kernel} (custom scheduler: aimos_sched)`],
        ['OK', 'Started Journal Service'],
        ['OK', 'Started D-Bus System Message Bus'],
        ['OK', 'Started aimos-schedctl.service — scheduler profiles (Go)'],
        ['OK', 'Started aimos-telemetryd.service — metrics → D-Bus (Go)'],
        ['OK', 'Started ollama.service — local LLM runtime'],
        ['OK', 'Started aimos-agentd.service — D-Bus ↔ Ollama bridge (Go)'],
        ['OK', 'Reached target Graphical Interface'],
        ['', 'Starting GNOME Shell 50 (Glass)…']
    ];

    const ASSISTANT_SUGGESTIONS = [
        'Что такое AI_M_OS?',
        'Как устроен планировщик?',
        'Включи режим для ИИ',
        'Какие сервисы работают?',
        'Кто автор?'
    ];

    // app — какое приложение открыть, если пользователь просит «открой/покажи»
    const ASSISTANT_RULES = [
        {
            test: /(привет|здравств|hello|^hi\b|хай)/,
            reply: () => 'Привет! Спросите про планировщик, сервисы, стек или автора — или попросите переключить профиль ядра.'
        },
        {
            test: /(монитор|monitor|нагрузк|загрузк|cpu|процессор|температур)/,
            app: 'monitor',
            reply: () => `Сейчас загрузка CPU ${pct(avgLoad())}, температура ${Math.round(state.temp)}°C, частота ${state.freq.toFixed(1)} GHz (профиль ${SCHED_MODES[state.mode].label}).`
        },
        {
            test: /(планировщ|sched|ядр|kernel)/,
            app: 'scheduler',
            reply: () => 'В AI_M_OS собственный планировщик ядра с профилями под задачу: BALANCED, LOW_LATENCY, AI_INFERENCE и POWER_SAVE. Профиль меняет квант времени, вытеснение и привязку потоков к ядрам. Попробуйте: «включи режим для ИИ».'
        },
        {
            test: /(сервис|демон|daemon|d-?bus|(^|[^a-z])go([^a-z]|$))/,
            app: 'services',
            reply: () => 'Системные сервисы написаны на Go и общаются через D-Bus: aimos-schedctl управляет профилями планировщика, aimos-telemetryd публикует метрики, aimos-agentd связывает шину с Ollama. Монитор на C# подписывается на эти сигналы.'
        },
        {
            test: /(стек|stack|технолог|язык|написан)/,
            reply: () => 'Ядро и планировщик — C, системные демоны — Go, монитор — C# (Avalonia UI), утилиты — Python, интерфейс — GNOME 50 с glassmorphism, ИИ — Ollama и локальные LLM.'
        },
        {
            test: /(автор|кто (сделал|создал|написал)|максим|mentolka|разработчик)/,
            reply: () => 'AI_M_OS разрабатывает Максим (Mentolka1207) — системный разработчик: Linux, собственные ОС и дистрибутивы, локальные LLM и 3D WebGL.'
        },
        {
            test: /(gnome|glass|интерфейс|дизайн|(^|[^a-z])ui([^a-z]|$)|рабоч)/,
            reply: () => 'Интерфейс — GNOME 50 с собственной темой в стиле glassmorphism: полупрозрачные панели, размытие фона и акцентные свечения. Это превью повторяет его в браузере.'
        },
        {
            test: /(github|исходник|код|репозитор|source)/,
            app: 'about',
            reply: () => 'Исходники AI_M_OS открыты на GitHub — ссылка есть в окне «About AI_M_OS» и в меню питания.'
        },
        {
            test: /(что так|что это|about|ai_m_os|aimos|расскаж|о систем)/,
            app: 'about',
            reply: () => 'AI_M_OS — AI-powered операционная система на базе Arch Linux: собственный планировщик в ядре, GNOME 50 + glassmorphism, Go-демоны поверх D-Bus, монитор на C# и локальный ИИ-ассистент на Ollama.'
        }
    ];

    const ASSISTANT_FALLBACK =
        'Я работаю офлайн в демо-режиме, поэтому знаю немного: спросите про планировщик, сервисы и D-Bus, стек, интерфейс или автора. ' +
        'Ещё могу переключить профиль ядра — например, «включи режим низкой задержки».';

    // =========================================================
    // 2. КОНСТАНТЫ, ИКОНКИ И УТИЛИТЫ
    // =========================================================
    const HISTORY_LEN = 60;
    const TICK_MS = 800;
    const MAX_CHAT_MESSAGES = 40;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compactQuery = window.matchMedia('(max-width: 760px)');

    const svg = inner =>
        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

    const ICONS = {
        monitor: svg('<rect x="3" y="4" width="18" height="13" rx="2"/><polyline points="6 12 9 9 12 13 15 8 18 11"/><path d="M9 21h6M12 17v4"/>'),
        chip: svg('<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'),
        spark: svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M12 8l1 2.5 2.5 1-2.5 1L12 15l-1-2.5-2.5-1 2.5-1z"/>'),
        layers: svg('<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>'),
        info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
        grid: svg('<rect x="4" y="4" width="4" height="4" rx="1"/><rect x="10" y="4" width="4" height="4" rx="1"/><rect x="16" y="4" width="4" height="4" rx="1"/><rect x="4" y="10" width="4" height="4" rx="1"/><rect x="10" y="10" width="4" height="4" rx="1"/><rect x="16" y="10" width="4" height="4" rx="1"/><rect x="4" y="16" width="4" height="4" rx="1"/><rect x="10" y="16" width="4" height="4" rx="1"/><rect x="16" y="16" width="4" height="4" rx="1"/>'),
        power: svg('<path d="M12 3v9"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>'),
        wifi: svg('<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>'),
        volume: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6"/>'),
        github: svg('<path d="M9 19c-4 1.3-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>'),
        min: svg('<path d="M6 12h12"/>'),
        max: svg('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
        close: svg('<path d="M7 7l10 10M17 7L7 17"/>'),
        send: svg('<path d="M4 12l16-8-6 16-2.5-6.5z"/>')
    };

    const APPS = [
        {
            id: 'monitor', name: 'System Monitor', sub: 'C# · Avalonia UI',
            tint: 'linear-gradient(135deg,#0284c7,#38bdf8)', icon: ICONS.monitor, size: [600, 480],
            template: monitorTemplate, update: updateMonitor
        },
        {
            id: 'scheduler', name: 'Kernel Scheduler', sub: 'C · профили ядра',
            tint: 'linear-gradient(135deg,#7c3aed,#c084fc)', icon: ICONS.chip, size: [560, 540],
            template: schedulerTemplate, update: updateScheduler
        },
        {
            id: 'assistant', name: 'AI Assistant', sub: `Ollama · ${CONFIG.aiModel}`,
            tint: 'linear-gradient(135deg,#db2777,#f472b6)', icon: ICONS.spark, size: [440, 540],
            template: assistantTemplate, mount: mountAssistant
        },
        {
            id: 'services', name: 'Services', sub: 'Go-демоны · D-Bus',
            tint: 'linear-gradient(135deg,#059669,#34d399)', icon: ICONS.layers, size: [620, 480],
            template: servicesTemplate, mount: mountServices, update: updateServices
        },
        {
            id: 'about', name: 'About AI_M_OS', sub: 'системная информация',
            tint: 'linear-gradient(135deg,#475569,#94a3b8)', icon: ICONS.info, size: [540, 420],
            template: aboutTemplate
        }
    ];

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
    const pct = v => `${Math.round(v * 100)}%`;
    const pad2 = n => String(n).padStart(2, '0');
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];

    function timeStamp() {
        const d = new Date();
        return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
    }

    function fmtUptime(ms) {
        const s = Math.max(0, Math.floor(ms / 1000));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = s % 60;
        if (h) return `${h}ч ${pad2(m)}м`;
        if (m) return `${m}м ${pad2(sec)}с`;
        return `${sec}с`;
    }

    function getRepoUrl() {
        const fromPage = document.querySelector('[data-aimos-boot]')?.getAttribute('data-aimos-repo');
        return fromPage && /^https:\/\//i.test(fromPage) ? fromPage : CONFIG.repoUrl;
    }

    // Все таймауты регистрируются, чтобы корректно гаситься при выключении
    const timers = new Set();
    function later(fn, ms) {
        const id = setTimeout(() => {
            timers.delete(id);
            fn();
        }, ms);
        timers.add(id);
        return id;
    }

    // =========================================================
    // 3. СОСТОЯНИЕ СИМУЛЯЦИИ
    // =========================================================
    const state = { bootToken: 0 };
    const windows = new Map();
    let isOpen = false;
    let lastFocus = null;
    let focusedId = null;
    let zTop = 20;
    let tickTimer = null;
    let clockTimer = null;

    let root, bootScreen, bootLog, desktop, workspace, dock, overview, searchInput, appGrid, powerMenu, toastHost, clockEl;

    function resetState() {
        const m = SCHED_MODES.balanced;
        Object.assign(state, {
            mode: 'balanced',
            cores: Array.from({ length: CONFIG.coreCount }, () => m.baseLoad),
            history: Array(HISTORY_LEN).fill(m.baseLoad),
            temp: 48,
            freq: m.freq,
            mem: m.memGiB,
            services: {},
            dbus: [],
            schedLog: [],
            booted: false,
            bootToken: state.bootToken + 1
        });

        SERVICES.forEach(s => {
            state.services[s.id] = {
                status: 'active',
                startedAt: Date.now() - (300 + Math.random() * 3 * 3600) * 1000
            };
        });

        pushSchedLog(`[sched] профиль BALANCED загружен (slice=${m.slice}, governor=${m.governor})`);
    }

    function avgLoad() {
        return state.cores.reduce((sum, v) => sum + v, 0) / state.cores.length;
    }

    function coreTarget(i, m) {
        const noise = (Math.random() - 0.5) * 2 * m.spread;
        switch (state.mode) {
            case 'ai': return (i < 4 ? 0.9 : 0.28) + noise;
            case 'powersave': return i < 2 ? 0.32 + noise : 0.03 + noise * 0.2;
            case 'latency': return (i < 2 ? 0.62 : 0.36) + noise;
            default: return m.baseLoad + noise;
        }
    }

    function pushSchedLog(line) {
        state.schedLog.push(`${timeStamp()}  ${line}`);
        if (state.schedLog.length > 40) state.schedLog.shift();
    }

    function pushDbus(line) {
        state.dbus.push(`${timeStamp()}  ${line}`);
        if (state.dbus.length > 60) state.dbus.shift();
    }

    function emitDbusTraffic() {
        const avg = avgLoad();
        const options = [
            () => `signal  :1.42 /org/aimos/Telemetry  org.aimos.Telemetry.Sample  cpu=${pct(avg)} temp=${Math.round(state.temp)}°C`,
            () => `method  :1.58 → org.aimos.Scheduler.GetMode  ⇒ "${SCHED_MODES[state.mode].label}"`,
            () => `signal  :1.17 /org/gnome/Shell  org.gnome.Shell.WindowFocused`,
            () => `signal  :1.42 /org/aimos/Telemetry  org.aimos.Telemetry.Memory  used=${state.mem.toFixed(1)}GiB`
        ];
        if (state.mode === 'ai') {
            options.push(() => `signal  :1.73 /org/aimos/Agent  org.aimos.Agent.InferenceDone  tokens=${64 + Math.floor(Math.random() * 192)} latency=${180 + Math.floor(Math.random() * 420)}ms`);
        }
        pushDbus(pick(options)());
    }

    function tick() {
        const m = SCHED_MODES[state.mode];
        for (let i = 0; i < state.cores.length; i++) {
            const target = clamp(coreTarget(i, m), 0.02, 0.99);
            state.cores[i] += (target - state.cores[i]) * 0.35;
        }

        const avg = avgLoad();
        state.history.push(avg);
        if (state.history.length > HISTORY_LEN) state.history.shift();

        state.temp += ((34 + avg * 58) - state.temp) * 0.15;
        state.freq += ((m.freq * (0.86 + Math.random() * 0.14)) - state.freq) * 0.3;
        state.mem += ((m.memGiB + (Math.random() - 0.5) * 0.6) - state.mem) * 0.2;

        if (Math.random() < 0.55) emitDbusTraffic();
        updateWindows();
    }

    // =========================================================
    // 4. ПОСТРОЕНИЕ DOM (ЛЕНИВО, ОДИН РАЗ)
    // =========================================================
    function ensureDom() {
        if (root) return;

        const dockItems = APPS.map(app => `
            <button type="button" class="aimos-dock-item" data-dock-app="${app.id}" data-tip="${escapeHtml(app.name)}" aria-label="${escapeHtml(app.name)}">
                <span class="aimos-app-icon" style="--tint:${app.tint}">${app.icon}</span>
            </button>`).join('');

        root = document.createElement('div');
        root.className = 'aimos-root';
        root.id = 'aimos-root';
        root.hidden = true;
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'AI_M_OS — интерактивное превью рабочего стола');

        root.innerHTML = `
            <div class="aimos-boot" data-boot-screen tabindex="-1">
                <div class="aimos-boot-logo">AI_M_OS</div>
                <div class="aimos-boot-log" data-boot-log aria-live="polite"></div>
                <div class="aimos-boot-hint">Нажмите любую клавишу или кликните, чтобы пропустить</div>
            </div>

            <div class="aimos-desktop" data-desktop>
                <header class="aimos-topbar">
                    <button type="button" class="aimos-pill aimos-activities" data-action="activities" aria-expanded="false" aria-label="Обзор приложений">
                        <span class="aimos-ws-dots" aria-hidden="true"><i class="is-on"></i><i></i><i></i></span>
                        <span class="aimos-activities-label">Обзор</span>
                    </button>

                    <span class="aimos-clock" data-clock></span>

                    <div class="aimos-tray">
                        <button type="button" class="aimos-pill aimos-tray-mode" data-open-app="scheduler" title="Профиль планировщика" data-tray-mode>BALANCED</button>
                        <span class="aimos-tray-icons" aria-hidden="true">${ICONS.wifi}${ICONS.volume}</span>
                        <button type="button" class="aimos-pill aimos-power" data-action="power-menu" aria-expanded="false" aria-haspopup="menu" aria-label="Системное меню">
                            ${ICONS.power}
                        </button>

                        <div class="aimos-power-menu" data-power-menu role="menu" hidden>
                            <div class="aimos-menu-head">
                                <span class="aimos-avatar" aria-hidden="true">M</span>
                                <div>
                                    <strong>${escapeHtml(CONFIG.user)}@${escapeHtml(CONFIG.hostname)}</strong>
                                    <small data-menu-mode>BALANCED</small>
                                </div>
                            </div>
                            <button type="button" class="aimos-menu-item" role="menuitem" data-open-app="scheduler">${ICONS.chip}<span>Профиль планировщика</span></button>
                            <button type="button" class="aimos-menu-item" role="menuitem" data-open-app="about">${ICONS.info}<span>О системе</span></button>
                            <a class="aimos-menu-item" role="menuitem" href="${escapeHtml(getRepoUrl())}" target="_blank" rel="noopener noreferrer">${ICONS.github}<span>Исходники на GitHub ↗</span></a>
                            <div class="aimos-menu-sep"></div>
                            <button type="button" class="aimos-menu-item is-danger" role="menuitem" data-action="shutdown">${ICONS.power}<span>Выключить превью</span></button>
                        </div>
                    </div>
                </header>

                <div class="aimos-workspace" data-workspace>
                    <div class="aimos-watermark" aria-hidden="true">
                        <strong>AI_M_OS</strong>
                        <span>GNOME 50 Glass · интерактивное превью</span>
                        <small>Перетаскивайте окна за заголовок · двойной клик — развернуть · Esc — выйти</small>
                    </div>
                </div>

                <div class="aimos-overview" data-overview hidden>
                    <input type="search" class="aimos-search" data-search placeholder="Поиск приложений…" aria-label="Поиск приложений" autocomplete="off" spellcheck="false" />
                    <div class="aimos-app-grid" data-app-grid></div>
                </div>

                <nav class="aimos-dock" data-dock aria-label="Док приложений">
                    ${dockItems}
                    <span class="aimos-dock-sep" aria-hidden="true"></span>
                    <button type="button" class="aimos-dock-item" data-action="activities" data-tip="Все приложения" aria-label="Все приложения">
                        <span class="aimos-app-icon aimos-app-icon-ghost">${ICONS.grid}</span>
                    </button>
                </nav>

                <div class="aimos-toasts" data-toasts aria-live="polite"></div>
            </div>`;

        document.body.appendChild(root);

        bootScreen = root.querySelector('[data-boot-screen]');
        bootLog = root.querySelector('[data-boot-log]');
        desktop = root.querySelector('[data-desktop]');
        workspace = root.querySelector('[data-workspace]');
        dock = root.querySelector('[data-dock]');
        overview = root.querySelector('[data-overview]');
        searchInput = root.querySelector('[data-search]');
        appGrid = root.querySelector('[data-app-grid]');
        powerMenu = root.querySelector('[data-power-menu]');
        toastHost = root.querySelector('[data-toasts]');
        clockEl = root.querySelector('[data-clock]');

        root.addEventListener('click', onRootClick);
        root.addEventListener('pointerdown', onRootPointerDown);
        root.addEventListener('dblclick', onRootDblClick);
        root.addEventListener('submit', onRootSubmit);
        bootScreen.addEventListener('click', () => finishBoot(state.bootToken));

        searchInput.addEventListener('input', () => renderAppGrid(searchInput.value));
        searchInput.addEventListener('keydown', e => {
            if (e.key !== 'Enter') return;
            const first = appGrid.querySelector('[data-open-app]');
            if (first) {
                e.preventDefault();
                toggleOverview(false);
                openApp(first.dataset.openApp);
            }
        });
    }

    function renderAppGrid(filter) {
        const q = (filter || '').trim().toLowerCase();
        const list = APPS.filter(a => !q || a.name.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q));
        appGrid.innerHTML = list.length
            ? list.map(app => `
                <button type="button" class="aimos-app-tile" data-open-app="${app.id}">
                    <span class="aimos-app-icon" style="--tint:${app.tint}">${app.icon}</span>
                    <strong>${escapeHtml(app.name)}</strong>
                    <small>${escapeHtml(app.sub)}</small>
                </button>`).join('')
            : '<p class="aimos-overview-empty">Ничего не найдено</p>';
    }

    // =========================================================
    // 5. ЗАГРУЗКА И ВЫКЛЮЧЕНИЕ
    // =========================================================
    function startLiveTimers() {
        if (!isOpen || !state.booted || document.hidden) return;
        if (!clockTimer) clockTimer = setInterval(updateClock, 1000);
        if (!tickTimer) tickTimer = setInterval(tick, TICK_MS);
    }

    function stopLiveTimers() {
        if (tickTimer) {
            clearInterval(tickTimer);
            tickTimer = null;
        }
        if (clockTimer) {
            clearInterval(clockTimer);
            clockTimer = null;
        }
    }

    function onVisibilityChange() {
        if (!isOpen || !state.booted) return;
        if (document.hidden) {
            stopLiveTimers();
        } else {
            updateClock();
            tick();
            startLiveTimers();
        }
    }

    function boot() {
        if (isOpen) return;
        ensureDom();
        resetState();

        lastFocus = document.activeElement;
        isOpen = true;
        root.hidden = false;
        document.body.classList.add('aimos-active');
        const main = document.querySelector('main');
        if (main) main.inert = true;

        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('resize', clampWindows);

        desktop.classList.remove('is-ready');
        bootScreen.hidden = false;
        bootLog.textContent = '';
        bootScreen.focus?.();

        const token = state.bootToken;
        if (reduceMotion) {
            finishBoot(token);
            return;
        }

        let i = 0;
        const step = () => {
            if (token !== state.bootToken || state.booted) return;
            if (i < BOOT_LINES.length) {
                const [status, text] = BOOT_LINES[i++];
                const line = document.createElement('div');
                if (status) {
                    const ok = document.createElement('span');
                    ok.className = 'aimos-boot-ok';
                    ok.textContent = '[  OK  ] ';
                    line.appendChild(ok);
                } else {
                    line.className = 'aimos-boot-dim';
                    line.textContent = '         ';
                }
                line.appendChild(document.createTextNode(text));
                bootLog.appendChild(line);
                later(step, 110 + Math.random() * 90);
            } else {
                later(() => finishBoot(token), 380);
            }
        };
        step();
    }

    function finishBoot(token) {
        if (!isOpen || token !== state.bootToken || state.booted) return;
        state.booted = true;

        bootScreen.hidden = true;
        desktop.classList.add('is-ready');

        updateClock();
        syncModeUi();
        startLiveTimers();

        openApp('monitor');
        later(() => notify('Добро пожаловать в AI_M_OS', 'Откройте приложения в доке или через «Обзор». Попробуйте сменить профиль планировщика.'), reduceMotion ? 0 : 450);
        dock.querySelector('.aimos-dock-item')?.focus();
    }

    function shutdown() {
        if (!isOpen) return;
        isOpen = false;
        state.bootToken++;

        timers.forEach(clearTimeout);
        timers.clear();
        stopLiveTimers();

        windows.forEach(w => w.el.remove());
        windows.clear();
        focusedId = null;
        overview.hidden = true;
        powerMenu.hidden = true;
        toastHost.innerHTML = '';

        root.hidden = true;
        document.body.classList.remove('aimos-active');
        const main = document.querySelector('main');
        if (main) main.inert = false;

        document.removeEventListener('keydown', onKeyDown);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('resize', clampWindows);

        if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
        lastFocus = null;
    }

    function updateClock() {
        if (!clockEl) return;
        const d = new Date();
        const date = d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, '');
        clockEl.textContent = `${date}  ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    }

    // =========================================================
    // 6. ОКОННЫЙ МЕНЕДЖЕР
    // =========================================================
    function openApp(id) {
        const app = APPS.find(a => a.id === id);
        if (!app || !isOpen) return;

        const existing = windows.get(id);
        if (existing) {
            existing.el.classList.remove('is-min');
            focusWin(id);
            app.update?.(existing.body);
            return;
        }

        const el = document.createElement('section');
        el.className = 'aimos-window';
        el.dataset.app = id;
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-label', app.name);
        el.innerHTML = `
            <header class="aimos-titlebar">
                <span class="aimos-title-icon" style="background:${app.tint}">${app.icon}</span>
                <span class="aimos-title">${escapeHtml(app.name)}</span>
                <span class="aimos-title-sub">${escapeHtml(app.sub)}</span>
                <div class="aimos-wctl">
                    <button type="button" data-wctl="min" aria-label="Свернуть">${ICONS.min}</button>
                    <button type="button" data-wctl="max" aria-label="Развернуть">${ICONS.max}</button>
                    <button type="button" data-wctl="close" aria-label="Закрыть">${ICONS.close}</button>
                </div>
            </header>
            <div class="aimos-window-body">${app.template()}</div>`;

        const ws = workspace.getBoundingClientRect();
        const n = windows.size;
        const w = Math.min(app.size[0], ws.width - 16);
        const h = Math.min(app.size[1], ws.height - 92);
        const left = clamp(Math.round((ws.width - w) / 2) - 140 + n * 40, 8, Math.max(8, ws.width - w - 8));
        const top = clamp(20 + n * 30, 8, Math.max(8, ws.height - h - 84));
        Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });

        workspace.appendChild(el);
        const body = el.querySelector('.aimos-window-body');
        windows.set(id, { el, app, body });

        app.mount?.(body);
        app.update?.(body);
        focusWin(id);
    }

    function focusWin(id) {
        const win = windows.get(id);
        if (!win) return;
        focusedId = id;
        win.el.style.zIndex = String(++zTop);
        windows.forEach((w, key) => w.el.classList.toggle('is-focused', key === id));
        syncDock();
    }

    function focusTopmost() {
        let bestKey = null;
        let bestZ = -1;
        windows.forEach((w, key) => {
            const z = Number(w.el.style.zIndex) || 0;
            if (!w.el.classList.contains('is-min') && z > bestZ) {
                bestZ = z;
                bestKey = key;
            }
        });
        if (bestKey) {
            focusWin(bestKey);
        } else {
            focusedId = null;
            windows.forEach(w => w.el.classList.remove('is-focused'));
            syncDock();
        }
    }

    function minimizeWin(id) {
        const win = windows.get(id);
        if (!win) return;
        win.el.classList.add('is-min');
        win.el.classList.remove('is-focused');
        if (focusedId === id) focusTopmost();
        else syncDock();
    }

    function toggleMax(id) {
        const win = windows.get(id);
        if (!win) return;
        const isMax = win.el.classList.toggle('is-max');
        win.el.querySelector('[data-wctl="max"]')?.setAttribute('aria-label', isMax ? 'Восстановить' : 'Развернуть');
        focusWin(id);
        win.app.update?.(win.body);
    }

    function closeWin(id) {
        const win = windows.get(id);
        if (!win) return;
        win.el.remove();
        windows.delete(id);
        if (focusedId === id) focusTopmost();
        else syncDock();
    }

    function syncDock() {
        if (!dock) return;
        dock.querySelectorAll('[data-dock-app]').forEach(item => {
            const id = item.dataset.dockApp;
            const win = windows.get(id);
            item.classList.toggle('is-running', Boolean(win));
            item.classList.toggle('is-focused', Boolean(win) && focusedId === id && !win.el.classList.contains('is-min'));
        });
    }

    function onDockClick(id) {
        const win = windows.get(id);
        if (!win) {
            openApp(id);
        } else if (win.el.classList.contains('is-min')) {
            win.el.classList.remove('is-min');
            focusWin(id);
            win.app.update?.(win.body);
        } else if (focusedId === id) {
            minimizeWin(id);
        } else {
            focusWin(id);
        }
    }

    function updateWindows() {
        windows.forEach(w => {
            if (!w.el.classList.contains('is-min')) w.app.update?.(w.body);
        });
    }

    function clampWindows() {
        if (!workspace) return;
        const ws = workspace.getBoundingClientRect();
        windows.forEach(({ el }) => {
            const l = parseFloat(el.style.left) || 0;
            const t = parseFloat(el.style.top) || 0;
            el.style.left = `${clamp(l, 80 - el.offsetWidth, ws.width - 80)}px`;
            el.style.top = `${clamp(t, 0, Math.max(0, ws.height - 44))}px`;
        });
        updateWindows();
    }

    function startDrag(e, el) {
        if (compactQuery.matches || el.classList.contains('is-max')) return;

        const titlebar = e.target.closest('.aimos-titlebar');
        const ws = workspace.getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        const offX = e.clientX - rect.left;
        const offY = e.clientY - rect.top;

        try {
            titlebar.setPointerCapture?.(e.pointerId);
        } catch {
            // Игнорируем, если указатель не поддерживает capture
        }
        el.classList.add('is-dragging');

        const move = ev => {
            const x = clamp(ev.clientX - ws.left - offX, 80 - rect.width, ws.width - 80);
            const y = clamp(ev.clientY - ws.top - offY, 0, ws.height - 44);
            el.style.left = `${x}px`;
            el.style.top = `${y}px`;
        };
        const up = () => {
            titlebar.removeEventListener('pointermove', move);
            titlebar.removeEventListener('pointerup', up);
            titlebar.removeEventListener('pointercancel', up);
            el.classList.remove('is-dragging');
        };

        titlebar.addEventListener('pointermove', move);
        titlebar.addEventListener('pointerup', up);
        titlebar.addEventListener('pointercancel', up);
        e.preventDefault();
    }

    // =========================================================
    // 7. ОБЗОР, МЕНЮ ПИТАНИЯ, УВЕДОМЛЕНИЯ
    // =========================================================
    function toggleOverview(force) {
        const show = force ?? overview.hidden;
        if (show === !overview.hidden) return;
        overview.hidden = !show;
        root.querySelectorAll('.aimos-topbar [data-action="activities"]').forEach(b => b.setAttribute('aria-expanded', String(show)));
        if (show) {
            togglePowerMenu(false);
            searchInput.value = '';
            renderAppGrid('');
            searchInput.focus();
        }
    }

    function togglePowerMenu(force) {
        const show = force ?? powerMenu.hidden;
        if (show === !powerMenu.hidden) return;
        powerMenu.hidden = !show;
        root.querySelector('[data-action="power-menu"]')?.setAttribute('aria-expanded', String(show));
        if (show) powerMenu.querySelector('.aimos-menu-item')?.focus();
    }

    function notify(title, text) {
        if (!toastHost || !isOpen) return;
        const toast = document.createElement('div');
        toast.className = 'aimos-toast';
        const strong = document.createElement('strong');
        strong.textContent = title;
        const span = document.createElement('span');
        span.textContent = text;
        toast.append(strong, span);
        toastHost.appendChild(toast);

        while (toastHost.children.length > 3) toastHost.firstElementChild.remove();
        later(() => toast.classList.add('is-out'), 3600);
        later(() => toast.remove(), 4000);
    }

    // =========================================================
    // 8. ПЛАНИРОВЩИК: ПЕРЕКЛЮЧЕНИЕ ПРОФИЛЕЙ
    // =========================================================
    function setMode(mode) {
        const m = SCHED_MODES[mode];
        if (!m) return;
        if (mode === state.mode) {
            syncModeUi();
            return;
        }

        const prev = SCHED_MODES[state.mode];
        state.mode = mode;
        pushSchedLog(`[sched] ${prev.label} → ${m.label}  policy="${m.policy}" slice=${m.slice}`);
        pushSchedLog(`[sched] governor=${m.governor}, affinity: ${m.affinity}`);
        pushDbus(`signal  :1.31 /org/aimos/Scheduler  org.aimos.Scheduler.ModeChanged  "${m.label}"`);
        notify('Профиль планировщика', `${m.title} (${m.label}). ${m.desc}`);

        syncModeUi();
        updateWindows();
    }

    function syncModeUi() {
        if (!root) return;
        const label = SCHED_MODES[state.mode].label;
        root.querySelectorAll('[data-tray-mode], [data-menu-mode]').forEach(el => {
            el.textContent = label;
        });
        root.querySelectorAll('[data-mode]').forEach(btn => {
            const on = btn.dataset.mode === state.mode;
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-checked', String(on));
            btn.tabIndex = on ? 0 : -1;
        });
    }

    // =========================================================
    // 9. ПРИЛОЖЕНИЯ
    // =========================================================
    function renderLog(pre, lines, count) {
        if (!pre) return;
        const text = lines.slice(-count).join('\n');
        if (pre.textContent === text) return;
        const stickToBottom = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 24;
        pre.textContent = text;
        if (stickToBottom) pre.scrollTop = pre.scrollHeight;
    }

    // --- 9.1 System Monitor (C# / Avalonia) ---
    function monitorTemplate() {
        const cores = state.cores.map((_, i) => `
            <div class="am-core"><span>CPU${i}</span><div class="am-bar"><i></i></div><em>0%</em></div>`).join('');
        const procRows = Array.from({ length: 7 }, (_, i) => `
            <tr data-proc-row="${i}">
                <td class="am-mono" data-cell="pid">—</td>
                <td data-cell="name">—</td>
                <td class="num" data-cell="cpu">0.0%</td>
                <td class="num" data-cell="mem">0.0 GiB</td>
            </tr>`).join('');
        return `
            <div class="am-stats">
                <div class="am-stat"><span>CPU</span><strong data-m="cpu">—</strong></div>
                <div class="am-stat"><span>TEMP</span><strong data-m="temp">—</strong></div>
                <div class="am-stat"><span>FREQ</span><strong data-m="freq">—</strong></div>
                <div class="am-stat"><span>RAM</span><strong data-m="mem">—</strong></div>
            </div>
            <canvas class="am-graph" data-m="graph" role="img" aria-label="График загрузки CPU за последние 48 секунд" aria-describedby="aimos-graph-desc"></canvas>
            <p id="aimos-graph-desc" class="am-sr-only" data-m="graph-summary"></p>
            <div class="am-cores">${cores}</div>
            <table class="am-table">
                <thead><tr><th>PID</th><th>Процесс</th><th class="num">CPU</th><th class="num">RAM</th></tr></thead>
                <tbody data-m="procs">${procRows}</tbody>
            </table>`;
    }

    function computeProcesses(avg) {
        const total = PROCESSES.reduce((sum, p) => sum + p.weight[state.mode], 0);
        return PROCESSES
            .map(p => ({
                pid: p.pid,
                name: p.name,
                cpu: Math.max(0.1, avg * 100 * (p.weight[state.mode] / total) * (0.85 + Math.random() * 0.3)),
                mem: p.memByMode?.[state.mode] ?? p.mem
            }))
            .sort((a, b) => b.cpu - a.cpu)
            .slice(0, 7);
    }

    function updateMonitor(body) {
        const avg = avgLoad();
        body.querySelector('[data-m="cpu"]').textContent = pct(avg);
        body.querySelector('[data-m="temp"]').textContent = `${Math.round(state.temp)}°C`;
        body.querySelector('[data-m="freq"]').textContent = `${state.freq.toFixed(1)} GHz`;
        body.querySelector('[data-m="mem"]').textContent = `${state.mem.toFixed(1)} / ${CONFIG.memTotalGiB} GiB`;

        body.querySelectorAll('.am-core').forEach((row, i) => {
            const v = state.cores[i];
            row.querySelector('i').style.width = pct(v);
            row.querySelector('em').textContent = pct(v);
            row.classList.toggle('is-hot', v > 0.85);
        });

        const procs = computeProcesses(avg);
        const procRows = body.querySelectorAll('[data-m="procs"] tr');
        procs.forEach((p, i) => {
            const row = procRows[i];
            if (!row) return;
            row.hidden = false;
            row.querySelector('[data-cell="pid"]').textContent = String(p.pid);
            row.querySelector('[data-cell="name"]').textContent = p.name;
            row.querySelector('[data-cell="cpu"]').textContent = `${p.cpu.toFixed(1)}%`;
            row.querySelector('[data-cell="mem"]').textContent = `${p.mem.toFixed(1)} GiB`;
        });
        for (let i = procs.length; i < procRows.length; i++) {
            procRows[i].hidden = true;
        }

        const pts = state.history;
        const latestPct = Math.round((pts[pts.length - 1] ?? avg) * 100);
        const avgHistPct = Math.round((pts.reduce((s, v) => s + v, 0) / Math.max(1, pts.length)) * 100);
        const maxHistPct = Math.round(Math.max(...pts) * 100);
        const minHistPct = Math.round(Math.min(...pts) * 100);
        const summary =
            `График загрузки CPU за последние 48 секунд: текущая ${latestPct}%, средняя ${avgHistPct}%, минимум ${minHistPct}%, максимум ${maxHistPct}%, температура ${Math.round(state.temp)}°C.`;

        const graph = body.querySelector('[data-m="graph"]');
        if (graph) {
            graph.setAttribute('aria-label', summary);
            drawGraph(graph);
        }
        const summaryEl = body.querySelector('[data-m="graph-summary"]');
        if (summaryEl && summaryEl.textContent !== summary) {
            summaryEl.textContent = summary;
        }
    }

    function drawGraph(canvas) {
        if (!canvas) return;
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;

        const dpr = window.devicePixelRatio || 1;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }

        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            const y = Math.round((h / 4) * i) + 0.5;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        const pts = state.history;
        const step = w / (HISTORY_LEN - 1);
        const x0 = w - (pts.length - 1) * step;
        const yOf = v => h - 6 - v * (h - 12);

        ctx.beginPath();
        pts.forEach((v, i) => {
            const x = x0 + i * step;
            if (i === 0) ctx.moveTo(x, yOf(v));
            else ctx.lineTo(x, yOf(v));
        });

        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.stroke();

        ctx.lineTo(w, h);
        ctx.lineTo(x0, h);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(192, 132, 252, 0.38)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = grad;
        ctx.fill();
    }

    // --- 9.2 Kernel Scheduler ---
    function schedulerTemplate() {
        const modes = Object.entries(SCHED_MODES).map(([key, m]) => `
            <button type="button" class="am-mode" role="radio" aria-checked="false" tabindex="${key === state.mode ? '0' : '-1'}" data-mode="${key}">
                <b>${m.label}</b>
                <strong>${escapeHtml(m.title)}</strong>
                <small>${escapeHtml(m.desc)}</small>
            </button>`).join('');
        return `
            <p class="am-lead am-muted">Собственный планировщик ядра AI_M_OS. Выберите профиль — нагрузка ядер в System Monitor изменится в реальном времени.</p>
            <div class="am-modes" role="radiogroup" aria-label="Профиль планировщика">${modes}</div>
            <dl class="am-kv" data-s="params">
                <dt>Политика</dt><dd data-sp="policy">—</dd>
                <dt>Квант времени</dt><dd data-sp="slice">—</dd>
                <dt>Вытеснение</dt><dd data-sp="preempt">—</dd>
                <dt>Привязка</dt><dd data-sp="affinity">—</dd>
                <dt>Governor</dt><dd data-sp="governor">—</dd>
                <dt>Частота</dt><dd data-sp="freq">—</dd>
                <dt>Нагрузка</dt><dd data-sp="load">—</dd>
            </dl>
            <div class="am-subhead">journalctl -k -f | grep sched</div>
            <pre class="am-log" data-s="log"></pre>`;
    }

    function updateScheduler(body) {
        const m = SCHED_MODES[state.mode];
        const updates = {
            policy: m.policy,
            slice: m.slice,
            preempt: m.preempt,
            affinity: m.affinity,
            governor: m.governor,
            freq: `${state.freq.toFixed(2)} GHz`,
            load: pct(avgLoad())
        };
        Object.entries(updates).forEach(([key, val]) => {
            const el = body.querySelector(`[data-sp="${key}"]`);
            if (el && el.textContent !== val) el.textContent = val;
        });
        renderLog(body.querySelector('[data-s="log"]'), state.schedLog, 12);
        syncModeUi();
    }

    // --- 9.3 AI Assistant (Ollama, офлайн-демо) ---
    function assistantTemplate() {
        const chips = ASSISTANT_SUGGESTIONS
            .map(s => `<button type="button" class="am-chip" data-suggest="${escapeHtml(s)}">${escapeHtml(s)}</button>`)
            .join('');
        return `
            <div class="am-chat-head">
                <span class="am-live-dot" aria-hidden="true"></span>
                <span>${escapeHtml(CONFIG.aiModel)} · ollama (локально)</span>
                <span class="am-muted">· демо-ответы без сети</span>
            </div>
            <div class="am-chat-log" data-c="log" aria-live="polite"></div>
            <div class="am-suggest">${chips}</div>
            <form class="am-chat-form" data-c="form">
                <input type="text" data-c="input" placeholder="Спросите ассистента…" autocomplete="off" spellcheck="false" aria-label="Сообщение ассистенту" maxlength="300" />
                <button type="submit" class="am-send" aria-label="Отправить">${ICONS.send}</button>
            </form>`;
    }

    function mountAssistant(body) {
        addMessage(body, 'bot', 'Привет! Я локальный ассистент AI_M_OS. Могу рассказать о системе, переключить профиль планировщика или открыть нужное приложение.');
    }

    function addMessage(body, who, text) {
        const log = body.querySelector('[data-c="log"]');
        const msg = document.createElement('div');
        msg.className = `am-msg is-${who}`;
        msg.textContent = text;
        log.appendChild(msg);
        while (log.children.length > MAX_CHAT_MESSAGES) {
            log.firstElementChild.remove();
        }
        log.scrollTop = log.scrollHeight;
        return msg;
    }

    function answer(text) {
        const q = text.toLowerCase();
        const wantsSwitch = /(режим|профил|mode|переключ|включи|поставь|switch)/.test(q);
        const wantsOpen = /(открой|покажи|запусти|open|show)/.test(q);

        if (wantsSwitch) {
            const target =
                /((^|[^а-яё])ии([^а-яё]|$)|(^|[^a-z])ai([^a-z]|$)|нейро|llm|инференс|inference|ollama)/.test(q) ? 'ai'
                    : /(игр|latency|задерж|отклик|game)/.test(q) ? 'latency'
                        : /(энерг|power|батар|эконом|тих)/.test(q) ? 'powersave'
                            : /(баланс|balanced|обычн|стандарт|default)/.test(q) ? 'balanced'
                                : null;
            if (target) {
                const m = SCHED_MODES[target];
                return {
                    reply: `Готово: переключаю планировщик в профиль ${m.label} (${m.title.toLowerCase()}). ${m.desc} Изменения видны в System Monitor.`,
                    action: () => setMode(target)
                };
            }
            return { reply: 'Доступные профили: BALANCED, LOW_LATENCY, AI_INFERENCE и POWER_SAVE. Скажите, например: «включи режим для ИИ».' };
        }

        for (const rule of ASSISTANT_RULES) {
            if (!rule.test.test(q)) continue;
            const openIt = Boolean(rule.app) && wantsOpen;
            const appName = openIt ? APPS.find(a => a.id === rule.app)?.name : '';
            return {
                reply: rule.reply() + (openIt ? ` Открываю ${appName}.` : ''),
                action: openIt ? () => openApp(rule.app) : null
            };
        }
        return { reply: ASSISTANT_FALLBACK };
    }

    function sendChat(body, raw) {
        const text = (raw || '').trim();
        if (!text || !body) return;

        addMessage(body, 'user', text);
        const msg = addMessage(body, 'bot', '');
        msg.classList.add('is-typing');

        const { reply, action } = answer(text);
        later(() => {
            action?.();
            typeInto(msg, reply, body);
        }, reduceMotion ? 0 : 520);
    }

    function typeInto(msg, text, body) {
        const log = body.querySelector('[data-c="log"]');
        if (reduceMotion) {
            msg.textContent = text;
            msg.classList.remove('is-typing');
            log.scrollTop = log.scrollHeight;
            return;
        }

        let i = 0;
        const step = () => {
            if (!msg.isConnected) return;
            i = Math.min(text.length, i + 3);
            msg.textContent = text.slice(0, i);
            log.scrollTop = log.scrollHeight;
            if (i < text.length) later(step, 16);
            else msg.classList.remove('is-typing');
        };
        step();
    }

    // --- 9.4 Services (Go-демоны + D-Bus) ---
    function servicesTemplate() {
        return `
            <table class="am-table am-svc-table">
                <thead><tr><th>Сервис</th><th>Язык</th><th>Статус</th><th class="num">Uptime</th><th></th></tr></thead>
                <tbody data-v="rows"></tbody>
            </table>
            <div class="am-subhead">dbus-monitor --system</div>
            <pre class="am-log am-log-tall" data-v="dbus"></pre>`;
    }

    function mountServices(body) {
        body.querySelector('[data-v="rows"]').innerHTML = SERVICES.map(s => `
            <tr data-svc="${s.id}">
                <td><strong>${escapeHtml(s.name)}</strong><div class="am-muted am-small">${escapeHtml(s.desc)}</div></td>
                <td><span class="am-lang" data-lang="${escapeHtml(s.lang)}">${escapeHtml(s.lang)}</span></td>
                <td><span class="am-status" data-cell="status">active</span></td>
                <td class="num am-mono" data-cell="uptime">—</td>
                <td class="num"><button type="button" class="am-btn am-btn-sm am-btn-ghost" data-restart="${s.id}">restart</button></td>
            </tr>`).join('');
    }

    function updateServices(body) {
        const now = Date.now();
        body.querySelectorAll('[data-svc]').forEach(row => {
            const st = state.services[row.dataset.svc];
            const activating = st.status === 'activating';
            const status = row.querySelector('[data-cell="status"]');
            status.textContent = activating ? 'activating' : 'active (running)';
            status.classList.toggle('is-activating', activating);
            row.querySelector('[data-cell="uptime"]').textContent = activating ? '—' : fmtUptime(now - st.startedAt);
            row.querySelector('[data-restart]').disabled = activating;
        });
        renderLog(body.querySelector('[data-v="dbus"]'), state.dbus, 18);
    }

    function restartService(id) {
        const svc = SERVICES.find(s => s.id === id);
        const st = state.services[id];
        if (!svc || !st || st.status === 'activating') return;

        st.status = 'activating';
        pushDbus(`signal  :1.1 /org/freedesktop/systemd1  JobNew  unit=${svc.name}.service`);
        updateWindows();

        later(() => {
            st.status = 'active';
            st.startedAt = Date.now();
            pushDbus(`signal  :1.1 /org/freedesktop/systemd1  JobRemoved  unit=${svc.name}.service result=done`);
            notify('Сервис перезапущен', `${svc.name}.service — active (running)`);
            updateWindows();
        }, 1300);
    }

    // --- 9.5 About AI_M_OS ---
    function aboutTemplate() {
        const rows = [
            ['ОС', 'AI_M_OS (на базе Arch Linux)'],
            ['Ядро', CONFIG.kernel],
            ['Планировщик', 'собственный, 4 профиля нагрузки'],
            ['Окружение', 'GNOME 50 + Glassmorphism'],
            ['Сервисы', 'Go-демоны поверх D-Bus'],
            ['Монитор', 'C# (Avalonia UI)'],
            ['ИИ', `Ollama · ${CONFIG.aiModel}`],
            ['Хост', `${CONFIG.user}@${CONFIG.hostname}`]
        ];
        return `
            <div class="am-about">
                <div class="am-about-logo" aria-hidden="true">AI</div>
                <div>
                    <h3>AI_M_OS</h3>
                    <p class="am-muted">AI-powered операционная система на базе Arch Linux</p>
                    <dl class="am-kv">${rows.map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join('')}</dl>
                    <div class="am-actions">
                        <a class="am-btn" href="${escapeHtml(getRepoUrl())}" target="_blank" rel="noopener noreferrer">${ICONS.github}<span>Исходники на GitHub ↗</span></a>
                        <button type="button" class="am-btn am-btn-ghost" data-open-app="scheduler">Открыть планировщик</button>
                    </div>
                    <p class="am-note">Это веб-симуляция интерфейса: метрики, сервисы и ответы ассистента генерируются прямо в браузере.</p>
                </div>
            </div>`;
    }

    // =========================================================
    // 10. ОБРАБОТЧИКИ СОБЫТИЙ
    // =========================================================
    function onRootClick(e) {
        const t = e.target;

        if (!powerMenu.hidden && !t.closest('.aimos-power-menu') && !t.closest('[data-action="power-menu"]')) {
            togglePowerMenu(false);
        }

        const actionEl = t.closest('[data-action]');
        if (actionEl) {
            const action = actionEl.dataset.action;
            if (action === 'activities') toggleOverview();
            else if (action === 'power-menu') togglePowerMenu();
            else if (action === 'shutdown') shutdown();
            return;
        }

        const openEl = t.closest('[data-open-app]');
        if (openEl) {
            toggleOverview(false);
            togglePowerMenu(false);
            openApp(openEl.dataset.openApp);
            return;
        }

        const dockEl = t.closest('[data-dock-app]');
        if (dockEl) {
            toggleOverview(false);
            onDockClick(dockEl.dataset.dockApp);
            return;
        }

        const wctl = t.closest('[data-wctl]');
        if (wctl) {
            const id = wctl.closest('.aimos-window')?.dataset.app;
            if (wctl.dataset.wctl === 'min') minimizeWin(id);
            else if (wctl.dataset.wctl === 'max') toggleMax(id);
            else if (wctl.dataset.wctl === 'close') closeWin(id);
            return;
        }

        const modeEl = t.closest('[data-mode]');
        if (modeEl) {
            setMode(modeEl.dataset.mode);
            return;
        }

        const restartEl = t.closest('[data-restart]');
        if (restartEl) {
            restartService(restartEl.dataset.restart);
            return;
        }

        const suggestEl = t.closest('[data-suggest]');
        if (suggestEl) {
            sendChat(suggestEl.closest('.aimos-window-body'), suggestEl.dataset.suggest);
            return;
        }

        if (t === overview || t === appGrid) toggleOverview(false);
    }

    function onRootPointerDown(e) {
        const winEl = e.target.closest('.aimos-window');
        if (!winEl) return;
        focusWin(winEl.dataset.app);

        const titlebar = e.target.closest('.aimos-titlebar');
        if (titlebar && !e.target.closest('button') && e.button === 0) {
            startDrag(e, winEl);
        }
    }

    function onRootDblClick(e) {
        const titlebar = e.target.closest('.aimos-titlebar');
        if (!titlebar || e.target.closest('button') || compactQuery.matches) return;
        toggleMax(titlebar.closest('.aimos-window').dataset.app);
    }

    function onRootSubmit(e) {
        const form = e.target.closest('[data-c="form"]');
        if (!form) return;
        e.preventDefault();
        const input = form.querySelector('[data-c="input"]');
        const text = input.value;
        input.value = '';
        sendChat(form.closest('.aimos-window-body'), text);
    }

    function getFocusableIn(container) {
        if (!container) return [];
        const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
        return Array.from(container.querySelectorAll(selector)).filter(el =>
            !el.closest('[hidden], [inert], .is-min')
            && el.getClientRects().length > 0
            && window.getComputedStyle(el).visibility !== 'hidden'
        );
    }

    function trapFocusTab(e, container) {
        const focusables = getFocusableIn(container);
        if (!focusables.length) {
            e.preventDefault();
            return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !container.contains(document.activeElement))) {
            e.preventDefault();
            first.focus();
        }
    }

    function moveLinearFocus(items, current, key, onMove) {
        const list = Array.from(items || []);
        const idx = list.indexOf(current);
        if (idx === -1 || !list.length) return false;

        let nextIdx = -1;
        if (key === 'ArrowRight' || key === 'ArrowDown') nextIdx = (idx + 1) % list.length;
        else if (key === 'ArrowLeft' || key === 'ArrowUp') nextIdx = (idx - 1 + list.length) % list.length;
        else if (key === 'Home') nextIdx = 0;
        else if (key === 'End') nextIdx = list.length - 1;
        if (nextIdx === -1) return false;

        const target = list[nextIdx];
        target.focus();
        onMove?.(target);
        return true;
    }

    function handleGridNavigation(e) {
        const tiles = Array.from(appGrid.querySelectorAll('.aimos-app-tile'));
        if (!tiles.length) return false;

        if (e.target === searchInput && e.key === 'ArrowDown') {
            e.preventDefault();
            tiles[0].focus();
            return true;
        }

        const idx = tiles.indexOf(e.target);
        if (idx === -1) return false;

        const firstTop = tiles[0].getBoundingClientRect().top;
        let cols = 1;
        while (cols < tiles.length && Math.abs(tiles[cols].getBoundingClientRect().top - firstTop) < 6) {
            cols++;
        }

        let nextIdx = -1;
        if (e.key === 'ArrowRight') nextIdx = Math.min(tiles.length - 1, idx + 1);
        else if (e.key === 'ArrowLeft') nextIdx = Math.max(0, idx - 1);
        else if (e.key === 'ArrowDown') nextIdx = Math.min(tiles.length - 1, idx + cols);
        else if (e.key === 'ArrowUp') {
            if (idx - cols < 0) {
                e.preventDefault();
                searchInput.focus();
                return true;
            }
            nextIdx = idx - cols;
        } else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tiles.length - 1;

        if (nextIdx !== -1) {
            e.preventDefault();
            tiles[nextIdx].focus();
            return true;
        }
        return false;
    }

    function onKeyDown(e) {
        if (!isOpen) return;
        if (!state.booted) {
            if (e.ctrlKey || e.metaKey || e.altKey || /^F([1-9]|1[0-2])$/.test(e.key)) return;
            e.preventDefault();
            finishBoot(state.bootToken);
            return;
        }

        if (e.key === 'Tab') {
            const trapTarget = !overview.hidden
                ? overview
                : (!powerMenu.hidden ? powerMenu : root);
            trapFocusTab(e, trapTarget);
            return;
        }

        if (e.key === 'Escape') {
            e.preventDefault();
            if (!overview.hidden) {
                toggleOverview(false);
                root.querySelector('.aimos-topbar [data-action="activities"]')?.focus();
            } else if (!powerMenu.hidden) {
                togglePowerMenu(false);
                root.querySelector('[data-action="power-menu"]')?.focus();
            } else if (e.target.matches?.('input')) {
                e.target.blur();
            } else {
                shutdown();
            }
            return;
        }

        if (!powerMenu.hidden && powerMenu.contains(e.target)) {
            const items = powerMenu.querySelectorAll('.aimos-menu-item');
            if (moveLinearFocus(items, e.target.closest('.aimos-menu-item'), e.key)) {
                e.preventDefault();
            }
            return;
        }

        if (!overview.hidden && (e.target === searchInput || appGrid.contains(e.target))) {
            handleGridNavigation(e);
            return;
        }

        const modeBtn = e.target.closest?.('.am-mode');
        if (modeBtn) {
            const group = modeBtn.closest('.am-modes');
            if (group && moveLinearFocus(group.querySelectorAll('.am-mode'), modeBtn, e.key, btn => setMode(btn.dataset.mode))) {
                e.preventDefault();
                return;
            }
        }

        const dockBtn = e.target.closest?.('.aimos-dock-item');
        if (dockBtn && (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End')) {
            if (moveLinearFocus(dock.querySelectorAll('.aimos-dock-item'), dockBtn, e.key)) {
                e.preventDefault();
            }
        }
    }

    // Кнопки запуска на странице: [data-aimos-boot]
    document.addEventListener('click', e => {
        const trigger = e.target.closest('[data-aimos-boot]');
        if (!trigger) return;
        e.preventDefault();
        boot();
    });

    window.AimOs = {
        boot,
        shutdown,
        get isOpen() {
            return isOpen;
        }
    };
})();
