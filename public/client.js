const get = id => document.getElementById(id);
const socket = io();
function log(id, message) {
  const list = get(id);
  const item = document.createElement('li');
  item.textContent = message;
  list.prepend(item);
  if (list.children.length > 12) list.lastElementChild.remove();
}

socket.on('connect', () => { get('socket-status').textContent = 'Підключено · ' + socket.id; });
socket.on('disconnect', () => { get('socket-status').textContent = 'Відключено · підключіться до кімнати повторно після відновлення зв’язку'; });
socket.on('connect_error', () => { get('socket-status').textContent = 'Помилка підключення'; });
socket.on('exception', data => log('global', data.message));
socket.on('pong', data => log('global', 'pong · ' + data.timestamp));
socket.on('globalAlert', data => log('global', data.message));
socket.on('feedingPlanUpdated', data => log('room-events', data.message + ' · тварина ' + data.petId + ' · ' + data.updatedAt));
get('broadcast').onclick = () => socket.emit('broadcastNotification', get('message').value);
get('ping').onclick = () => socket.emit('ping');
for (const action of ['join', 'leave']) {
  get(action).onclick = () => {
    socket.timeout(3000).emit(action + 'Room', get('room').value.trim(), (error, result) => {
      log('room-events', error ? 'Сервер не підтвердив дію' : (result.joined ? 'Приєднано · ' : 'Вихід · ') + result.room);
    });
  };
}

const stream = new EventSource('/notifications/events/stream');
stream.onopen = () => { get('sse-status').textContent = 'Підключено · оновлення кожні 5 секунд'; };
stream.onerror = () => { get('sse-status').textContent = 'Відновлюємо підключення…'; };
stream.onmessage = event => {
  const data = JSON.parse(event.data);
  log('sse', '#' + data.tick + ' · активних сокетів ' + data.connections + ' · ' + data.timestamp);
};

async function send(path, method, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(path, { method, headers, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error([data.message].flat().join(' · ') || 'HTTP ' + response.status);
  return data;
}

get('feeding').onsubmit = async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button');
  const { petId, adminKey, ...plan } = Object.fromEntries(new FormData(form));
  button.disabled = true;
  get('result').textContent = 'Надсилання…';
  try {
    const { accessToken } = await send('/auth/token', 'POST', { adminKey });
    const result = await send('/notifications/pets/' + encodeURIComponent(petId) + '/feeding-plan', 'PATCH', plan, accessToken);
    get('result').textContent = 'Подію й лист надіслано · ' + result.room;
  } catch (error) {
    get('result').textContent = error.message;
  } finally {
    button.disabled = false;
  }
};
