'use strict';

const POLL_INTERVAL_MS = 1500;
const HEADERS = { 'ngrok-skip-browser-warning': 'true' };
const $ = (id) => document.getElementById(id);
const slots = document.querySelectorAll('.player-slot');
let shownUrl = null;

// Buzzd server to talk to: ?server= if given, else whatever served this page.
let base = cleanUrl(new URL(location.href).searchParams.get('server') || location.origin);

function cleanUrl(raw) {
  const url = raw.trim().replace(/\/$/, '');
  return /^https?:\/\//.test(url) ? url : `https://${url}`;
}

function setText(headline, hint, name) {
  $('headline').textContent = headline;
  $('hint').textContent = '';
  if (name) {
    const b = document.createElement('b');
    b.textContent = name;
    $('hint').append(b);
  }
  $('hint').append(hint);
}

function render(data) {
  const server = data.ngrokUrl || base;
  const url = `${data.vercelUrl || location.origin}/?server=${encodeURIComponent(server.replace(/^http/, 'ws'))}&code=${data.roomCode}`;
  if (url !== shownUrl && typeof QRCode !== 'undefined') {
    $('qr-canvas').innerHTML = '';
    new QRCode($('qr-canvas'), { text: url, width: 512, height: 512, correctLevel: QRCode.CorrectLevel.M });
    $('room-code').textContent = data.roomCode;
    shownUrl = url;
  }

  const players = data.players || [];
  slots.forEach((el, i) => {
    const p = players.find((x) => x.slot === i + 1);
    const name = el.querySelector('.slot-name');
    el.classList.toggle('joined', !!p);
    el.classList.toggle('away', !!p && !p.connected);
    name.classList.toggle('slot-empty', !p);
    name.textContent = p ? p.name : 'Waiting';
    el.querySelector('.slot-tag').textContent = p && !p.connected ? 'Reconnecting' : (p && i === 0 ? 'Player 1, host' : `Player ${i + 1}`);
  });

  const host = players.find((p) => p.slot === 1);
  if (data.gameStarted) setText('Game on!', 'Eyes on the TV, thumbs on the buzzer.');
  else if (host) setText(players.length === 4 ? 'Everyone\u2019s in!' : 'Who else is playing?', ' picks the game on their phone.', host.name);
  else setText('Scan to grab a buzzer', `Point your phone camera at the code.${server.startsWith('http:') ? ' Use the same Wi-Fi as this TV.' : ''}`);
}

async function fetchStatus() {
  const res = await fetch(`${base}/status`, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function poll() {
  try {
    render(await fetchStatus());
  } catch { /* server restarting: keep the last screen */ }
  setTimeout(poll, POLL_INTERVAL_MS);
}

async function connect() {
  render(await fetchStatus());
  $('connect').classList.add('hidden');
  $('lobby').classList.remove('hidden');
  setTimeout(poll, POLL_INTERVAL_MS);
}

$('connect').addEventListener('submit', async (e) => {
  e.preventDefault();
  base = cleanUrl($('server-input').value);
  $('connect-status').textContent = 'Connecting\u2026';
  try {
    await connect();
  } catch {
    $('connect-status').textContent = 'No Buzzd server answered at that address. Check it and try again.';
  }
});

connect().catch(() => $('connect').classList.remove('hidden'));
