package expo.modules.transfer

import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.security.SecureRandom
import java.util.Collections
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledExecutorService
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

private const val MAX_PIN_TRIES = 5
private const val IDLE_MS = 10 * 60_000L
private const val SPARE_BYTES = 100L * 1024 * 1024

private class WebRequest(
  val method: String,
  val path: String,
  val query: String,
  val headers: Map<String, String>
)

class WebModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  private val lock = Any()
  private val clients = Collections.synchronizedSet(mutableSetOf<Socket>())
  private val uploads = AtomicInteger()
  private var pool: ExecutorService? = null
  private var timer: ScheduledExecutorService? = null
  private var pin = ""
  private var tries = 0
  @Volatile private var server: ServerSocket? = null
  @Volatile private var token: String? = null
  @Volatile private var decision: ArrayBlockingQueue<Boolean>? = null
  @Volatile private var lastActivity = 0L

  override fun definition() = ModuleDefinition {
    Name("Web")

    Events("onApprove", "onProgress", "onFile", "onStopped")

    AsyncFunction("start") {
      startServer()
    }

    Function("respond") { allow: Boolean ->
      decision?.offer(allow)
      Unit
    }

    Function("stop") {
      stopServer()
    }

    OnDestroy {
      stopServer()
    }
  }

  private fun startServer(): Map<String, Any> {
    stopServer()
    val addresses = privateAddresses()
    if (addresses.isEmpty()) {
      return mapOf("error" to "Pehle Wi-Fi se judo ya phone ka hotspot on karo")
    }
    val socket = (8080..8090).firstNotNullOfOrNull { port ->
      runCatching { ServerSocket(port) }.getOrNull()
    } ?: return mapOf("error" to "Server shuru nahi hua, app band karke dobara kholo")

    val workers = Executors.newFixedThreadPool(8)
    val checker = Executors.newSingleThreadScheduledExecutor()
    val code = String.format("%06d", SecureRandom().nextInt(1_000_000))

    synchronized(lock) {
      server = socket
      pool = workers
      timer = checker
      pin = code
      tries = 0
      token = null
      decision = null
    }
    lastActivity = System.currentTimeMillis()

    thread {
      while (!socket.isClosed) {
        val client = try {
          socket.accept()
        } catch (e: IOException) {
          break
        }
        clients.add(client)
        try {
          workers.execute { serve(socket, client) }
        } catch (e: Exception) {
          client.close()
        }
      }
    }

    checker.scheduleWithFixedDelay({
      if (uploads.get() == 0 && System.currentTimeMillis() - lastActivity > IDLE_MS) {
        stopWith("10 minute se kuch nahi hua, isliye band kar diya")
      }
    }, 30, 30, TimeUnit.SECONDS)

    return mapOf("urls" to addresses.map { "http://$it:${socket.localPort}" }, "pin" to code)
  }

  private fun stopServer() {
    synchronized(lock) {
      runCatching { server?.close() }
      server = null
      token = null
      decision?.offer(false)
      pool?.shutdownNow()
      timer?.shutdownNow()
      pool = null
      timer = null
    }
    synchronized(clients) {
      clients.forEach { runCatching { it.close() } }
      clients.clear()
    }
  }

  private fun stopWith(message: String) {
    if (server == null) return
    stopServer()
    sendEvent("onStopped", mapOf("message" to message))
  }

  private fun serve(owner: ServerSocket, client: Socket) {
    try {
      client.use {
        // sirf apne Wi-Fi ya hotspot wale
        if (!client.inetAddress.isSiteLocalAddress || server !== owner) return
        client.soTimeout = 30_000
        val input = BufferedInputStream(client.getInputStream())
        val output = client.getOutputStream()
        val request = readRequest(input) ?: return

        // DNS rebinding se bachne ke liye
        val hosts = privateAddresses().map { "$it:${owner.localPort}" }
        if (request.headers["host"] !in hosts) {
          reply(output, "403 Forbidden")
          return
        }
        route(owner, client, request, input, output)
      }
    } catch (e: Exception) {
      // connection toot gaya
    } finally {
      clients.remove(client)
    }
  }

  private fun route(
    owner: ServerSocket,
    client: Socket,
    request: WebRequest,
    input: InputStream,
    output: OutputStream
  ) {
    val ours = request.headers["x-myplayer"] == "1"

    when {
      request.method == "GET" && request.path == "/" ->
        reply(output, "200 OK", WEB_PAGE, "text/html; charset=utf-8")

      request.method == "POST" && request.path == "/api/pin" && ours ->
        checkPin(owner, client, request, input, output)

      request.method == "GET" && request.path == "/api/status" ->
        reply(output, if (authorized(request)) "200 OK" else "401 Unauthorized")

      request.method == "PUT" && request.path == "/api/upload" && ours ->
        if (authorized(request)) upload(request, input, output)
        else reply(output, "401 Unauthorized", "PIN dobara daalo")

      else -> reply(output, "404 Not Found")
    }
  }

  private fun authorized(request: WebRequest): Boolean {
    val current = token ?: return false
    return request.headers["cookie"].orEmpty().split(';').any { it.trim() == "mp=$current" }
  }

  private fun checkPin(
    owner: ServerSocket,
    client: Socket,
    request: WebRequest,
    input: InputStream,
    output: OutputStream
  ) {
    val length = request.headers["content-length"]?.toIntOrNull() ?: 0
    if (length !in 1..16) {
      reply(output, "400 Bad Request", "PIN 6 digit ka hota hai")
      return
    }
    val body = ByteArray(length)
    var read = 0
    while (read < length) {
      val count = input.read(body, read, length - read)
      if (count < 0) return
      read += count
    }

    val queue = ArrayBlockingQueue<Boolean>(1)
    var locked = false
    val problem: Pair<String, String>? = synchronized(lock) {
      when {
        server !== owner -> "503 Service Unavailable" to "Phone par band ho chuka hai"
        decision != null -> "429 Too Many Requests" to "Phone par pehle wala Allow baaki hai"
        String(body).trim() != pin -> {
          tries++
          locked = tries >= MAX_PIN_TRIES
          "401 Unauthorized" to "Galat PIN"
        }
        else -> {
          decision = queue
          null
        }
      }
    }

    if (problem != null) {
      reply(output, problem.first, problem.second)
      if (locked) stopWith("5 baar galat PIN aaya, isliye band kar diya")
      return
    }

    lastActivity = System.currentTimeMillis()
    sendEvent("onApprove", mapOf("ip" to client.inetAddress.hostAddress))
    val allowed = queue.poll(60, TimeUnit.SECONDS) == true
    synchronized(lock) { if (decision === queue) decision = null }

    if (!allowed || server !== owner) {
      reply(output, "403 Forbidden", "Phone par Allow nahi kiya gaya")
      return
    }

    val bytes = ByteArray(16).also { SecureRandom().nextBytes(it) }
    val next = bytes.joinToString("") { "%02x".format(it) }
    token = next
    reply(
      output,
      "200 OK",
      extra = listOf("Set-Cookie: mp=$next; HttpOnly; SameSite=Strict; Path=/")
    )
  }

  private fun upload(request: WebRequest, input: InputStream, output: OutputStream) {
    val length = request.headers["content-length"]?.toLongOrNull()
    if (length == null || length < 0) {
      reply(output, "400 Bad Request")
      return
    }
    val raw = request.query.split('&')
      .firstOrNull { it.startsWith("name=") }
      ?.substringAfter('=')
      .orEmpty()
    val name = cleanName(URLDecoder.decode(raw, "UTF-8"))

    if (StatFs(Environment.getExternalStorageDirectory().path).availableBytes < length + SPARE_BYTES) {
      reply(output, "507 Insufficient Storage", "Phone me jagah kam hai")
      return
    }

    uploads.incrementAndGet()
    try {
      save(input, name, length)
      sendEvent("onFile", mapOf("name" to name, "ok" to true))
      reply(output, "200 OK")
    } catch (e: Exception) {
      sendEvent("onFile", mapOf("name" to name, "ok" to false))
      runCatching { reply(output, "500 Internal Server Error", "Save nahi hui") }
    } finally {
      uploads.decrementAndGet()
      lastActivity = System.currentTimeMillis()
    }
  }

  private fun cleanName(name: String): String =
    name.substringAfterLast('/')
      .replace(Regex("[\\\\:*?\"<>|\\x00-\\x1f]"), "_")
      .trimStart('.')
      .takeLast(150)
      .ifBlank { "file" }

  private fun save(input: InputStream, name: String, length: Long) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val resolver = context.contentResolver
      val mime = MimeTypeMap.getSingleton()
        .getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase())
        ?: "application/octet-stream"
      val values = ContentValues().apply {
        put(MediaStore.Downloads.DISPLAY_NAME, name)
        put(MediaStore.Downloads.MIME_TYPE, mime)
        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MyPlayer")
        put(MediaStore.Downloads.IS_PENDING, 1)
      }
      val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
        ?: throw IOException("File ban nahi paayi")
      try {
        resolver.openOutputStream(uri)!!.use { copy(input, it, name, length) }
        val done = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
        resolver.update(uri, done, null, null)
      } catch (e: Exception) {
        resolver.delete(uri, null, null)
        throw e
      }
    } else {
      val folder = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
      val target = File(folder, "${System.currentTimeMillis()}-$name")
      try {
        target.outputStream().use { copy(input, it, name, length) }
      } catch (e: Exception) {
        target.delete()
        throw e
      }
    }
  }

  // file seedha disk par jaati hai, memory me nahi
  private fun copy(input: InputStream, output: OutputStream, name: String, length: Long) {
    val buffer = ByteArray(256 * 1024)
    var done = 0L
    var reported = 0L
    while (done < length) {
      val count = input.read(buffer, 0, minOf(buffer.size.toLong(), length - done).toInt())
      if (count < 0) throw IOException("Beech me ruk gaya")
      output.write(buffer, 0, count)
      done += count
      val now = System.currentTimeMillis()
      lastActivity = now
      if (now - reported > 300 || done == length) {
        reported = now
        sendEvent(
          "onProgress",
          mapOf("name" to name, "done" to done.toDouble(), "total" to length.toDouble())
        )
      }
    }
  }

  private fun readRequest(input: InputStream): WebRequest? {
    val bytes = ByteArrayOutputStream()
    var matched = 0
    while (matched < 4) {
      val next = input.read()
      if (next < 0 || bytes.size() >= 16384) return null
      bytes.write(next)
      matched = when (next) {
        "\r\n\r\n"[matched].code -> matched + 1
        '\r'.code -> 1
        else -> 0
      }
    }

    val lines = bytes.toString("ISO-8859-1").split("\r\n")
    val first = lines[0].split(' ')
    if (first.size < 3) return null
    val headers = lines.drop(1)
      .filter { it.contains(':') }
      .associate { it.substringBefore(':').trim().lowercase() to it.substringAfter(':').trim() }

    return WebRequest(
      first[0],
      first[1].substringBefore('?'),
      first[1].substringAfter('?', ""),
      headers
    )
  }

  private fun reply(
    output: OutputStream,
    status: String,
    body: String = "",
    type: String = "text/plain; charset=utf-8",
    extra: List<String> = emptyList()
  ) {
    val content = body.toByteArray()
    val head = listOf(
      "HTTP/1.1 $status",
      "Content-Type: $type",
      "Content-Length: ${content.size}",
      "Connection: close",
      "Cache-Control: no-store",
      "X-Content-Type-Options: nosniff",
      "X-Frame-Options: DENY",
      "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'"
    ) + extra
    output.write((head.joinToString("\r\n") + "\r\n\r\n").toByteArray())
    output.write(content)
    output.flush()
  }
}