function enableNavigation() {
  const nav = document.querySelector('.site-nav');
  if (!nav) return;

  const mobileToggle = nav.querySelector('[data-nav-toggle]');
  const menu = document.getElementById(mobileToggle.getAttribute('aria-controls'));
  const menuToggles = [...nav.querySelectorAll('[data-menu-toggle]')];

  function closeDropdowns(except) {
    for (const toggle of menuToggles) {
      if (toggle === except) continue;
      toggle.parentElement.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  }

  function setMobileOpen(open) {
    menu.classList.toggle('in', open);
    mobileToggle.classList.toggle('collapsed', !open);
    mobileToggle.setAttribute('aria-expanded', String(open));
    if (!open) closeDropdowns();
  }

  mobileToggle.addEventListener('click', () => setMobileOpen(!menu.classList.contains('in')));
  for (const toggle of menuToggles) {
    toggle.addEventListener('click', event => {
      event.preventDefault();
      const open = !toggle.parentElement.classList.contains('open');
      closeDropdowns(toggle);
      toggle.parentElement.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    toggle.addEventListener('keydown', event => {
      if (event.key === ' ') {
        event.preventDefault();
        toggle.click();
      }
    });
  }

  document.addEventListener('click', event => {
    if (!nav.contains(event.target)) closeDropdowns();
  });
  nav.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const open = menuToggles.find(toggle => toggle.parentElement.classList.contains('open'));
    if (open) {
      closeDropdowns();
      open.focus();
    } else if (menu.classList.contains('in')) {
      setMobileOpen(false);
      mobileToggle.focus();
    }
  });
}

function enableLabDayPicker(select) {
  const table = document.getElementById(select.getAttribute('aria-controls'));
  if (!table || !table.rows.length) return;

  const today = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'America/Los_Angeles',
  }).format(new Date());
  const days = Array.from(table.rows[0].cells).slice(1);
  let todayColumn = '';

  for (const [index, cell] of days.entries()) {
    const name = cell.textContent.trim().toLowerCase();
    const label = name.charAt(0).toUpperCase() + name.slice(1);
    const column = String(index + 1);
    const isToday = name === today.toLowerCase();
    select.add(new Option(isToday ? `${label} (today)` : label, column));
    if (isToday) todayColumn = column;
  }

  function showSelectedDay() {
    const column = select.value;
    const showAll = column === 'all';
    table.classList.toggle('lab-hours-filtered', !showAll);

    for (const row of table.rows) {
      for (let index = 1; index < row.cells.length; index++) {
        row.cells[index].hidden = !showAll && String(index) !== column;
      }
    }
  }

  if (todayColumn && window.matchMedia('(max-width: 767px)').matches) {
    select.value = todayColumn;
  }

  select.addEventListener('change', showSelectedDay);
  window.addEventListener('pageshow', showSelectedDay);
  select.closest('.lab-day-picker').hidden = false;
  showSelectedDay();
}

function enableProjectFilters() {
  const group = document.querySelector('.project-filters');
  if (!group) return;

  const buttons = Array.from(group.querySelectorAll('[data-project-filter]'));
  const activities = Array.from(document.querySelectorAll('[data-project-category]'));
  const status = document.getElementById('project-filter-status');

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const category = button.dataset.projectFilter;
      let count = 0;

      for (const activity of activities) {
        const visible = category === 'all' || activity.dataset.projectCategory === category;
        activity.hidden = !visible;
        if (visible) count++;
      }

      for (const option of buttons) {
        option.setAttribute('aria-pressed', String(option === button));
      }

      status.textContent = category === 'all'
        ? `Showing all ${count} activities.`
        : `Showing ${count} ${count === 1 ? 'activity' : 'activities'}.`;
    });
  }
  group.hidden = false;
}

function enableBackToTop() {
  const link = document.querySelector('.back-to-top');
  if (!link) return;

  function updateVisibility() {
    link.hidden = window.scrollY < Math.min(360, window.innerHeight / 2);
  }

  window.addEventListener('scroll', updateVisibility, { passive: true });
  window.addEventListener('resize', updateVisibility);
  window.addEventListener('pageshow', updateVisibility);
  updateVisibility();
}

function enableBannerHighlight() {
  const banner = document.querySelector('.home-banner');
  if (!banner || !window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;

  banner.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const bounds = banner.getBoundingClientRect();
    banner.style.setProperty('--highlight-x', `${event.clientX - bounds.left}px`);
    banner.style.setProperty('--highlight-y', `${event.clientY - bounds.top}px`);
    banner.classList.add('is-pointer-over');
  });
  banner.addEventListener('pointerleave', () => banner.classList.remove('is-pointer-over'));
}

function enableCalendarEmbed() {
  const panel = document.querySelector('[data-calendar-panel]');
  if (!panel) return;

  const toggle = panel.querySelector('.calendar-toggle');
  const container = panel.querySelector('.calendar-embed');
  const calendarLink = panel.querySelector('.calendar-external-link');

  toggle.addEventListener('click', () => {
    if (!container.hidden) {
      container.replaceChildren();
      container.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = 'Show calendar';
      return;
    }

    const frame = document.createElement('iframe');
    frame.title = 'WATT events calendar';
    frame.referrerPolicy = 'no-referrer';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    frame.src = calendarLink.href;
    container.append(frame);
    container.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.textContent = 'Hide calendar';
  });

  toggle.hidden = false;
}

function enableSoireeCountdown() {
  const countdown = document.querySelector('.soiree-countdown');
  if (!countdown) return;

  const startsAt = Date.parse(document.getElementById('soiree-start').dateTime);
  if (!Number.isFinite(startsAt)) return;

  const units = ['days', 'hours', 'minutes', 'seconds'].map(unit =>
    countdown.querySelector('[data-countdown-unit="' + unit + '"]')
  );
  const completion = countdown.querySelector('.soiree-countdown-complete');
  let timer;

  function stop() {
    window.clearTimeout(timer);
  }

  function update() {
    stop();
    const remaining = Math.max(0, startsAt - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    const values = [
      Math.floor(seconds / 86400),
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ];
    units.forEach((unit, index) => {
      unit.textContent = String(values[index]).padStart(2, '0');
    });
    completion.hidden = remaining > 0;

    if (remaining > 0 && !document.hidden) {
      timer = window.setTimeout(update, remaining % 1000 || 1000);
    }
  }

  document.addEventListener('visibilitychange', update);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', update);
  update();
  countdown.hidden = false;
}

enableNavigation();
enableCalendarEmbed();
enableSoireeCountdown();
document.querySelectorAll('.lab-day-picker select').forEach(enableLabDayPicker);
enableProjectFilters();
enableBackToTop();
enableBannerHighlight();
