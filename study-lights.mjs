export function openStudyLights() {
  const dialog = document.createElement('dialog');
  dialog.className = 'v103dialog v13dialog';
  const button = (label, action) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.onclick = action;
    return element;
  };
  const close = button('×', () => dialog.close());
  close.setAttribute('aria-label', 'Close Study Lights');
  const heading = document.createElement('h2');
  heading.textContent = 'Study Lights';
  const label = document.createElement('label');
  label.textContent = 'Local pairing code';
  const pairing = document.createElement('input');
  pairing.type = 'password';
  pairing.autocomplete = 'off';
  label.append(pairing);
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const controls = [button('Study On', () => send('on')), button('Study Off', () => send('off'))];
  async function send(state) {
    const code = pairing.value.trim();
    if (!code) {
      status.textContent = 'Enter the pairing code shown in the local Study bridge window.';
      pairing.focus();
      return;
    }
    controls.forEach(control => { control.disabled = true; });
    status.textContent = 'Sending command…';
    try {
      const response = await fetch('http://127.0.0.1:4486/study', {
        method: 'POST', headers: {'Content-Type':'application/json','X-Study-Pairing':code},
        body: JSON.stringify({state}), signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw Error(result.error || 'Study command failed.');
      status.textContent = 'Study '+state+' command sent.';
    } catch (error) {
      status.textContent = error instanceof TypeError
        ? 'Start the local Study bridge on this PC and allow local network access if prompted.'
        : error.message;
    } finally {
      controls.forEach(control => { control.disabled = false; });
    }
  }
  dialog.append(close, heading, label, ...controls, status);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  document.body.append(dialog);
  dialog.showModal();
}
