const status = document.querySelector('#status');
function show(error) {
  status.textContent = error.message || String(error);
}
async function send(message) {
  const result = await chrome.runtime.sendMessage(message);
  if (!result.ok) throw new Error(result.error);
  return result;
}
document.querySelector('#connect').onclick = () => send({ type: 'OPEN_APP' }).catch(show);
document.querySelector('#friends').onclick = () =>
  send({ type: 'OPEN_APP', view: 'friends' }).catch(show);
document.querySelector('#history').onclick = () =>
  chrome.tabs.create({ url: 'https://www.youtube.com/feed/history' });
document.querySelector('#disconnect').onclick = async () => {
  try {
    await send({ type: 'DISCONNECT' });
    status.textContent = 'Disconnected.';
    showConnection(false);
  } catch (e) {
    show(e);
  }
};
function showConnection(connected) {
  status.textContent = connected
    ? 'Connected. Open a video to send it or check Messages.'
    : 'Connect your account to share videos on YouTube.';
  document.querySelector('#connect').hidden = connected;
  for (const id of ['youtube', 'history', 'disconnect'])
    document.getElementById(id).hidden = !connected;
}
document.querySelector('#youtube').onclick = () =>
  chrome.tabs.create({ url: 'https://www.youtube.com/' });
send({ type: 'STATUS' })
  .then((s) => showConnection(s.connected))
  .catch(show);
