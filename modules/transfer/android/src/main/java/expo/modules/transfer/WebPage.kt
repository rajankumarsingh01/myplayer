package expo.modules.transfer

internal val WEB_PAGE = """
<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MyPlayer</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0B0D12; color: #F5F7FA; margin: 0; }
  main { max-width: 560px; margin: 40px auto; padding: 0 16px; }
  input, button { font-size: 18px; padding: 12px; border-radius: 10px; border: 1px solid #252B38; }
  input { background: #161A23; color: #F5F7FA; width: 160px; letter-spacing: 4px; }
  button { background: #6C8CFF; color: #fff; cursor: pointer; }
  #drop { border: 2px dashed #6C8CFF; border-radius: 16px; padding: 48px 16px; text-align: center; }
  label, a { color: #6C8CFF; text-decoration: underline; cursor: pointer; }
  ul { list-style: none; padding: 0; }
  li { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid #252B38; }
  li > :first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
</head>
<body>
<main>
  <h1>MyPlayer</h1>
  <section id="login">
    <p>Phone par dikh raha 6 digit PIN daalo</p>
    <input id="pin" inputmode="numeric" maxlength="6" autocomplete="off">
    <button id="go">Jodo</button>
  </section>
  <section id="send" hidden>
    <h3>Phone ko bhejo</h3>
    <div id="drop">Files yahan khicho ya <label>computer se chuno<input id="files" type="file" multiple hidden></label></div>
    <ul id="list"></ul>
    <h3>Phone se aayi files</h3>
    <ul id="shared"></ul>
  </section>
  <p id="message"></p>
</main>
<script>
  function byId(id) { return document.getElementById(id); }
  var queue = [];
  var busy = false;

  function show(connected) {
    byId('login').hidden = connected;
    byId('send').hidden = !connected;
  }

  function refresh() {
    if (byId('send').hidden) return;
    fetch('/api/files')
      .then(function (r) {
        if (r.status === 401) { show(false); return null; }
        return r.json();
      })
      .then(function (files) {
        if (!files) return;
        var list = byId('shared');
        list.textContent = '';
        files.forEach(function (file) {
          var row = document.createElement('li');
          var link = document.createElement('a');
          var size = document.createElement('span');
          link.href = '/api/download?id=' + file.id;
          link.textContent = file.name;
          link.setAttribute('download', file.name);
          size.textContent = file.size < 0 ? '' : (file.size / 1048576).toFixed(1) + ' MB';
          row.appendChild(link);
          row.appendChild(size);
          list.appendChild(row);
        });
      })
      .catch(function () {});
  }

  fetch('/api/status').then(function (r) { show(r.ok); refresh(); });
  setInterval(refresh, 3000);

  function connect() {
    byId('go').disabled = true;
    byId('message').textContent = 'Phone par Allow dabao...';
    fetch('/api/pin', { method: 'POST', headers: { 'X-MyPlayer': '1' }, body: byId('pin').value.trim() })
      .then(function (r) {
        return r.text().then(function (text) {
          byId('go').disabled = false;
          byId('message').textContent = r.ok ? '' : text;
          if (r.ok) { show(true); refresh(); }
        });
      })
      .catch(function () {
        byId('go').disabled = false;
        byId('message').textContent = 'Phone se connect nahi ho paaya';
      });
  }

  function add(files) {
    for (var i = 0; i < files.length; i++) {
      var row = document.createElement('li');
      var name = document.createElement('span');
      var state = document.createElement('span');
      name.textContent = files[i].name;
      state.textContent = 'Intezaar';
      row.appendChild(name);
      row.appendChild(state);
      byId('list').appendChild(row);
      queue.push({ file: files[i], state: state });
    }
    next();
  }

  function next() {
    if (busy || !queue.length) return;
    busy = true;
    var item = queue.shift();
    var request = new XMLHttpRequest();
    function finish(text) {
      item.state.textContent = text;
      busy = false;
      next();
    }
    request.open('PUT', '/api/upload?name=' + encodeURIComponent(item.file.name));
    request.setRequestHeader('X-MyPlayer', '1');
    request.upload.onprogress = function (e) {
      item.state.textContent = Math.floor(e.loaded * 100 / e.total) + '%';
    };
    request.onload = function () {
      if (request.status === 401) show(false);
      finish(request.status === 200 ? 'Ho gaya' : request.responseText || 'Nahi gayi');
    };
    request.onerror = function () { finish('Ruk gaya'); };
    request.send(item.file);
  }

  byId('go').onclick = connect;
  byId('pin').onkeydown = function (e) { if (e.key === 'Enter') connect(); };
  byId('files').onchange = function () { add(this.files); this.value = ''; };
  window.ondragover = function (e) { e.preventDefault(); };
  window.ondrop = function (e) {
    e.preventDefault();
    if (!byId('send').hidden) add(e.dataTransfer.files);
  };
</script>
</body>
</html>
""".trimIndent()