(() => {
  const setSelect = document.getElementById('set-select');
  const setHint = document.getElementById('set-hint');
  const timeInput = document.getElementById('time-input');
  const cookiesInput = document.getElementById('cookies-input');
  const errorBox = document.getElementById('error');
  const form = document.getElementById('create-form');
  const themePicker = document.getElementById('theme-picker');
  const modeSelect = document.getElementById('mode-select');
  const stealSettings = document.getElementById('steal-settings');
  const stealDecrease = document.getElementById('steal-decrease');
  const stealPenalty = document.getElementById('steal-penalty');
  const stealOpportunities = document.getElementById('steal-opportunities');
  const stealInputs = [stealDecrease, stealPenalty, stealOpportunities];
  const example = document.getElementById('steal-example');

  function updateMode() {
    const steal = modeSelect.value === 'steal';
    stealSettings.hidden = !steal;
    for (const input of stealInputs) input.disabled = !steal;
    document.getElementById('mode-hint').textContent = steal
      ? 'Teams can steal after a wrong answer. Two connected host screens are required.'
      : 'Correct answers earn full points. Wrong answers subtract the question value.';
    if (!steal || stealInputs.some(input => !input.validity.valid)) {
      example.textContent = '';
      return;
    }
    const values = Array.from({ length: stealOpportunities.valueAsNumber + 1 },
      (_, i) => Math.max(0, 100 - i * stealDecrease.valueAsNumber));
    const losses = values.map(value => Math.floor(value * stealPenalty.valueAsNumber / 100));
    const penalties = losses.map(loss => loss ? `−${loss}` : '0');
    example.textContent = `100-point question · Correct ${values.join(' → ')} · Wrong ${penalties.join(' → ')}. Penalties round down to whole points.`;
  }
  modeSelect.addEventListener('change', updateMode);
  for (const input of stealInputs) input.addEventListener('input', updateMode);
  updateMode();

  let sets = [];
  let selectedTheme = document.documentElement.dataset.theme;

  const themeDialog = document.getElementById('theme-dialog');
  const moreThemes = document.getElementById('more-themes');
  const morePreview = moreThemes.querySelector('.theme-swatch-preview');
  const swatches = themePicker.querySelectorAll('[data-theme-value]');

  function selectTheme(swatch) {
    selectedTheme = swatch.dataset.themeValue;
    document.documentElement.dataset.theme = selectedTheme;
    swatches.forEach(button => button.setAttribute('aria-pressed', button === swatch));

    const fromDialog = themeDialog.contains(swatch);
    moreThemes.classList.toggle('selected', fromDialog);
    moreThemes.setAttribute('aria-label', fromDialog
      ? 'More themes, selected ' + swatch.textContent.trim()
      : 'More themes');
    if (fromDialog) {
      morePreview.dataset.theme = selectedTheme;
      themeDialog.close();
    } else {
      delete morePreview.dataset.theme;
    }
  }

  moreThemes.addEventListener('click', () => {
    themeDialog.showModal();
    const current = themeDialog.querySelector('[aria-pressed="true"]');
    (current || themeDialog.querySelector('[data-theme-value]')).focus();
  });
  document.getElementById('close-themes').addEventListener('click', () => themeDialog.close());
  swatches.forEach(button => button.addEventListener('click', () => selectTheme(button)));
  selectTheme(themePicker.querySelector(`[data-theme-value="${selectedTheme}"]`));

  // Load question sets
  fetch('/api/question-sets')
    .then(async r => {
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Failed to load question sets');
      return data;
    })
    .then(data => {
      sets = data;
      if (sets.length === 0) {
        setSelect.innerHTML = '<option value="">No question sets available</option>';
        setSelect.disabled = true;
        return;
      }
      setSelect.replaceChildren(...sets.map(s => new Option(s.name, s.filename)));
      updateSetHint();
    })
    .catch(err => {
      setSelect.innerHTML = '<option value="">Failed to load question sets</option>';
      setSelect.disabled = true;
      showError(err.message);
    });

  setSelect.addEventListener('change', updateSetHint);

  function updateSetHint() {
    const s = sets.find(s => s.filename === setSelect.value);
    if (s) {
      setHint.textContent = `${s.question_count} questions · categories: ${s.categories.join(', ')}`;
    } else {
      setHint.textContent = '';
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError();
    if (!setSelect.value) {
      showError('Pick a question set');
      return;
    }
    const time = parseInt(timeInput.value, 10);
    if (isNaN(time) || time < 1 || time > 120) {
      showError('Question time must be between 1 and 120');
      return;
    }

    try {
      const res = await fetch('/api/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question_set: setSelect.value,
          question_time: time,
          theme: selectedTheme,
          cookies_enabled: cookiesInput.checked,
          game_mode: modeSelect.value,
          ...(modeSelect.value === 'steal' && {
            steal_decrease: stealDecrease.valueAsNumber,
            steal_penalty: stealPenalty.valueAsNumber,
            steal_opportunities: stealOpportunities.valueAsNumber,
          }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Create failed');
        return;
      }
      // Stash host token so the host page can authenticate
      localStorage.setItem(`jeoparty:host:${data.code}`, data.host_token);
      window.location.href = data.host_url;
    } catch (err) {
      showError('Network error');
    }
  });

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
  }
})();
