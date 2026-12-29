package expo.modules.transfer

internal val WEB_PAGE = """
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MyPlayer</title>
<style>
  @font-face { font-family: Outfit; src: url(/outfit400.ttf); font-weight: 400; }
  @font-face { font-family: Outfit; src: url(/outfit700.ttf); font-weight: 700; }
  * { box-sizing: border-box; font-family: Outfit, "Segoe UI", sans-serif; }
  [hidden] { display: none !important; }
  body { margin: 0; min-height: 100vh; color: #F3F8F7; background: #0E2A30 radial-gradient(900px 500px at 50% -10%, #1E5560, transparent) no-repeat; }
  main { max-width: 1040px; margin: 0 auto; padding: 0 24px 32px; }
  header { display: flex; align-items: center; gap: 14px; padding: 22px 0; border-bottom: 1px solid #2A5660; }
  .logo { width: 46px; height: 46px; border-radius: 14px; background: #FFB42E; color: #0E2A30; display: grid; place-items: center; font-size: 20px; }
  .brand { flex: 1; font-size: 24px; font-weight: 700; }
  .badge { border: 1px solid #2A5660; border-radius: 20px; padding: 8px 14px; font-size: 14px; color: #A5C4C4; }
  .hero { text-align: center; padding: 40px 0 28px; }
  h1 { margin: 0 0 8px; font-size: 40px; } h2 { margin: 0 0 6px; font-size: 22px; }
  p { margin: 6px 0 14px; } .muted, .hero p { color: #A5C4C4; }
  .card { background: #17404A; border: 1px solid #2A5660; border-radius: 26px; padding: 28px; min-width: 0; box-shadow: 0 20px 50px rgba(0,0,0,.28); }
  #login { max-width: 440px; margin: 0 auto; text-align: center; }
  #send { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 24px; align-items: start; }
  input#pin { width: 100%; margin-bottom: 16px; padding: 14px; font-size: 30px; letter-spacing: 12px; text-align: center; color: #F3F8F7; background: #0E2A30; border: 1px solid #2A5660; border-radius: 18px; }
  input#pin:focus { outline: 2px solid #FFB42E; }
  button, .pick, a.get { display: inline-block; min-height: 46px; padding: 12px 28px; border: 0; border-radius: 24px; background: #FFB42E; color: #0E2A30; font-size: 16px; font-weight: 700; text-decoration: none; cursor: pointer; }
  button:hover, .pick:hover, a.get:hover { filter: brightness(1.08); }
  button:disabled { opacity: .6; }
  #drop { margin-top: 12px; border: 2px dashed #FFB42E; border-radius: 20px; padding: 44px 16px; text-align: center; background: rgba(255,180,46,.06); }
  ul { list-style: none; padding: 0; margin: 14px 0 0; }
  li { display: flex; align-items: center; gap: 12px; padding: 12px 14px; margin-top: 8px; border-radius: 16px; background: #0E2A30; }
  li span:first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #shared:empty::after { content: "No files yet"; display: block; text-align: center; padding: 44px 0; color: #A5C4C4; }
  #message { text-align: center; color: #FFB42E; }
  footer { margin-top: 36px; text-align: center; color: #A5C4C4; font-size: 14px; } footer b { color: #FFB42E; }
</style>
</head>
<body>
<main>
  <header><span class="logo">&#9654;</span><span class="brand">MyPlayer</span><span class="badge">Encrypted connection</span></header>
  <div class="hero"><h1>Transfer files</h1><p>Fast, private transfer between this computer and your phone. Nothing goes to the internet.</p></div>
  <section id="login" class="card">
    <h2>Enter the PIN</h2>
    <p class="muted">The 6 digit PIN is shown on your phone</p>
    <input id="pin" inputmode="numeric" maxlength="6" autocomplete="off">
    <button id="go">Connect</button>
  </section>
  <section id="send" hidden>
    <div class="card">
      <h2>Send to phone</h2>
      <div id="drop"><p>Drag and drop files here</p><label class="pick">Choose files<input id="files" type="file" multiple hidden></label></div>
      <ul id="list"></ul>
    </div>
    <div class="card">
      <h2>Files from phone</h2>
      <p class="muted">Choose "Send files to laptop" on your phone</p>
      <ul id="shared"></ul>
    </div>
  </section>
  <p id="message"></p>
  <footer>Made by <b>Rajan Kumar Singh</b></footer>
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
          link.textContent = 'Download';
          link.className = 'get';
          var label = document.createElement('span');
          label.textContent = file.name;
          link.setAttribute('download', file.name);
          size.textContent = file.size < 0 ? '' : (file.size / 1048576).toFixed(1) + ' MB';
          row.appendChild(label);
          row.appendChild(size);
          row.appendChild(link);
          list.appendChild(row);
        });
      })
      .catch(function () {});
  }

  fetch('/api/status').then(function (r) { show(r.ok); refresh(); });
  setInterval(refresh, 3000);

  function connect() {
    byId('go').disabled = true;
    byId('message').textContent = 'Tap Allow on your phone...';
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
        byId('message').textContent = 'Could not reach the phone';
      });
  }

  function add(files) {
    for (var i = 0; i < files.length; i++) {
      var row = document.createElement('li');
      var name = document.createElement('span');
      var state = document.createElement('span');
      name.textContent = files[i].name;
      state.textContent = 'Waiting';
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
      finish(request.status === 200 ? 'Done' : request.responseText || 'Failed');
    };
    request.onerror = function () { finish('Interrupted'); };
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
