const get = id => document.getElementById(id);
const socket = io();

function log(id, message) {
  const list = get(id);
  const entry = document.createElement('li');
  entry.textContent = message;
  list.prepend(entry);
  if (list.children.length > 10) list.lastElementChild.remove();
}

socket.on('connect', () => { get('socket-status').textContent = 'Підключено · ' + socket.id; });
socket.on('disconnect', () => { get('socket-status').textContent = 'Відключено. Після відновлення приєднайтеся повторно.'; });
socket.on('connect_error', () => { get('socket-status').textContent = 'Помилка підключення'; });
socket.on('exception', data => log('global', data.message));
socket.on('pong', data => log('global', 'pong · ' + data.timestamp));
socket.on('globalAlert', data => log('global', data.message));
socket.on('dropStarted', data => log('room-events', 'Продаж стартував · ' + data.name + ' · ' + data.season));
get('ping').onclick = () => socket.emit('ping');
get('broadcast').onclick = () => socket.emit('broadcastNotification', get('message').value);

for (const action of ['join', 'leave']) {
  get(action).onclick = () => {
    const id = get('collection').value;
    if (!id) return log('room-events', 'Оберіть колекцію');
    socket.timeout(3000).emit(action + 'Room', 'drop_' + id, (error, data) => {
      log('room-events', error ? 'Дію не підтверджено' : (data.joined ? 'Приєднано · ' : 'Вихід · ') + data.room);
    });
  };
}

const stream = new EventSource('/notifications/events/stream');
stream.onopen = () => { get('sse-status').textContent = 'Підключено · інтервал 5 секунд'; };
stream.onerror = () => { get('sse-status').textContent = 'Відновлюємо підключення…'; };
stream.onmessage = event => {
  const data = JSON.parse(event.data);
  log('sse', '#' + data.tick + ' · сокетів ' + data.connections + ' · ' + data.timestamp);
};

async function request(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error([data.message].flat().join(' · ') || 'HTTP ' + response.status);
  return data;
}
function post(path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  return request(path, { method: 'POST', headers, body: JSON.stringify(body) });
}

request('/collections').then(collections => {
  get('collection').replaceChildren(new Option('Оберіть колекцію', ''));
  for (const item of collections) get('collection').add(new Option(item.name + ' · ' + item.season, item.id));
  get('collection').disabled = !collections.length;
  if (!collections.length) log('room-events', 'Створіть колекцію через API');
}).catch(error => log('room-events', error.message));

get('drop').onsubmit = async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const id = get('collection').value;
  if (!id) {
    get('result').textContent = 'Оберіть колекцію';
    return;
  }
  const button = form.querySelector('button');
  const { email, password, customerEmail } = Object.fromEntries(new FormData(form));
  button.disabled = true;
  get('result').textContent = 'Надсилання…';
  try {
    const { accessToken } = await post('/auth/login', { email, password });
    await post('/collections/' + encodeURIComponent(id) + '/drop', { customerEmail }, accessToken);
    get('result').textContent = 'Продаж стартував, лист надіслано';
  } catch (error) {
    get('result').textContent = error.message;
  } finally {
    button.disabled = false;
  }
};
