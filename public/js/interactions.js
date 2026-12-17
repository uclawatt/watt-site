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

document.querySelectorAll('.lab-day-picker select').forEach(enableLabDayPicker);
enableProjectFilters();
enableBackToTop();
