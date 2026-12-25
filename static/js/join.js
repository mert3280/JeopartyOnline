(() => {
  const socket = io({ transports: ['polling', 'websocket'] });
  const codeInput = document.getElementById('code-input');
  const role = document.getElementById('join-role');
  const judgeRole = document.getElementById('judge-role');

  function setHostAvailable(available) {
    judgeRole.disabled = judgeRole.hidden = !available;
    role.hidden = !available;
    document.getElementById('join-role-label').hidden = !available;
    document.getElementById('judge-role-hint').hidden = !available;
    if (!available) role.value = 'player';
  }

  function watchGame() {
    setHostAvailable(false);
    const code = codeInput.value.trim();
    if (/^\d{6}$/.test(code) && socket.connected) {
      socket.emit('player:request_state', { code });
    }
  }

  socket.on('connect', watchGame);
  socket.on('disconnect', () => setHostAvailable(false));
  socket.on('state', state => {
    if (state.code === codeInput.value.trim()) setHostAvailable(state.judge_join_available === true);
  });
  ['game:cancelled', 'game:ended'].forEach(event => socket.on(event, watchGame));
  codeInput.addEventListener('input', watchGame);
  document.getElementById('join-form').addEventListener('submit', event => {
    event.preventDefault();
    const code = codeInput.value.trim();
    if (/^\d{6}$/.test(code)) {
      const path = role.value === 'judge' && !judgeRole.disabled ? 'judge' : 'play';
      window.location.href = `/${path}/${code}`;
    }
  });
})();
