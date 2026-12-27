package expo.modules.transfer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import android.util.Base64
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLSocket
import kotlin.concurrent.thread

private const val PORT = 49521
private const val MAGIC = "MYPLAYER3"
private const val BUFFER = 256 * 1024
private const val MAX_FILES = 500
private const val ACCEPT_SECONDS = 60L
private const val NORMAL_TIMEOUT = 30_000
// Badi file ko verify aur copy karne mein time lagta hai
private const val LONG_TIMEOUT = 10 * 60_000
private val IPV4 = Regex("^(\\d{1,3}\\.){3}\\d{1,3}$")
private val HASH = Regex("^[0-9a-f]{64}$")

private data class Offered(val name: String, val size: Long, val hash: String)
private data class Source(val uri: Uri, val name: String, val size: Long)

private fun sha256(): MessageDigest = MessageDigest.getInstance("SHA-256")

private fun MessageDigest.hex(): String = digest().joinToString("") { "%02x".format(it) }

class TransferModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  @Volatile private var server: ServerSocket? = null
  @Volatile private var incoming: Socket? = null
  @Volatile private var outgoing: Socket? = null
  @Volatile private var decision: ArrayBlockingQueue<Boolean>? = null
  @Volatile private var cancelled = false
  @Volatile private var session = 0
  @Volatile private var host: DirectHost? = null
  @Volatile private var client: DirectClient? = null

  override fun definition() = ModuleDefinition {
    Name("Transfer")

    Events("onRequest", "onProgress", "onReceived", "onReceiveError")

    AsyncFunction("startReceiving") { direct: Boolean, promise: Promise ->
      start(direct, promise)
    }

    Function("stopReceiving") {
      stop()
      Unit
    }

    Function("respond") { accept: Boolean ->
      decision?.offer(accept)
      Unit
    }

    AsyncFunction("scanQr") { promise: Promise ->
      val options = GmsBarcodeScannerOptions.Builder()
        .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
        .enableAutoZoom()
        .build()
      GmsBarcodeScanning.getClient(appContext.currentActivity ?: context, options)
        .startScan()
        .addOnSuccessListener { promise.resolve(it.rawValue) }
        .addOnCanceledListener { promise.resolve(null) }
        .addOnFailureListener {
          promise.reject("ERR_SCAN", "Scanner nahi khula. Internet on karke dobara try karo", it)
        }
      Unit
    }

    AsyncFunction("send") { uris: List<String>, pairing: Map<String, String>, promise: Promise ->
      cancelled = false
      thread {
        try {
          promise.resolve(sendFiles(uris.map { Uri.parse(it) }, pairing))
        } catch (e: Exception) {
          val message = if (cancelled) {
            "Roka gaya. Dobara bhejoge to wahi se shuru hoga"
          } else {
            e.message ?: "Bhej nahi paaye"
          }
          promise.reject("ERR_SEND", message, e)
        }
      }
      Unit
    }

    Function("cancelSend") {
      cancelSend()
    }

    OnDestroy {
      stop()
      cancelSend()
    }
  }

  private fun cancelSend() {
    cancelled = true
    client?.cancel()
    outgoing?.close()
  }

  // ---------- Receive ----------

  private fun start(direct: Boolean, promise: Promise) {
    stop()
    val id = session

    if (!direct) {
      val ip = privateAddresses().firstOrNull()
      if (ip == null) {
        promise.reject("ERR_RECEIVE", "Pehle Wi-Fi se connect karo", null)
      } else {
        openServer(ip, null, id, promise)
      }
      return
    }

    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      promise.reject("ERR_DIRECT", "Direct mode ke liye Android 10 ya upar chahiye", null)
      return
    }
    val link = DirectHost(context)
    host = link
    link.start(
      onReady = { network -> openServer(network.ip, network, id, promise) },
      onError = { message -> promise.reject("ERR_DIRECT", message, null) }
    )
  }

  private fun openServer(ip: String, network: DirectNetwork?, id: Int, promise: Promise) {
    thread {
      try {
        if (id != session) throw IOException("Band kar diya")
        val (socket, fp) = Tls.createServer(PORT)
        server = socket

        val bytes = ByteArray(16)
        SecureRandom().nextBytes(bytes)
        val token = bytes.joinToString("") { "%02x".format(it) }

        val payload = JSONObject()
          .put("v", 1)
          .put("ip", ip)
          .put("token", token)
          .put("fp", fp)
        if (network != null) {
          payload.put("ssid", network.ssid).put("pass", network.pass)
        }

        thread { acceptLoop(socket, token) }
        promise.resolve(mapOf("ip" to ip, "qr" to qrDataUri(payload.toString())))
      } catch (e: Exception) {
        promise.reject("ERR_RECEIVE", e.message ?: "Receive shuru nahi hua", e)
      }
    }
  }

  private fun stop() {
    session++
    decision?.offer(false)
    server?.close()
    server = null
    incoming?.close()
    incoming = null
    host?.stop()
    host = null
  }

  private fun qrDataUri(text: String): String {
    val size = 512
    val matrix = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, size, size)
    val pixels = IntArray(size * size) {
      if (matrix.get(it % size, it / size)) Color.BLACK else Color.WHITE
    }
    val bitmap = Bitmap.createBitmap(pixels, size, size, Bitmap.Config.ARGB_8888)
    val output = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)
    return "data:image/png;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
  }

  private fun acceptLoop(socket: ServerSocket, token: String) {
    val store = ReceivedFiles(context)
    store.deleteOldPartials()

    while (!socket.isClosed) {
      try {
        (socket.accept() as SSLSocket).use { connection ->
          incoming = connection
          receive(connection, token, store)
        }
      } catch (e: Exception) {
        if (!socket.isClosed) {
          sendError("Transfer ruk gaya. Dobara bhejne par wahi se shuru hoga (${e.message})")
        }
      }
    }
  }

  private fun receive(connection: SSLSocket, token: String, store: ReceivedFiles) {
    connection.soTimeout = NORMAL_TIMEOUT
    val input = DataInputStream(BufferedInputStream(connection.inputStream))
    val output = DataOutputStream(connection.outputStream)

    if (input.readUTF() != MAGIC) return
    if (!MessageDigest.isEqual(input.readUTF().toByteArray(), token.toByteArray())) return

    val from = input.readUTF().take(40)
    val count = input.readInt()
    if (count !in 1..MAX_FILES) return
    val files = List(count) {
      Offered(safeName(input.readUTF()), input.readLong(), input.readUTF())
    }
    if (files.any { it.size < 0 || !HASH.matches(it.hash) }) return

    val total = files.sumOf { it.size }
    val remaining = files.sumOf { maxOf(0L, it.size - store.partial(it.hash).length()) }
    if (remaining + files.maxOf { it.size } > store.freeBytes()) {
      output.writeUTF("Receiver mein jagah kam hai")
      sendError("Phone mein jagah kam hai")
      return
    }

    val queue = ArrayBlockingQueue<Boolean>(1)
    decision = queue
    sendEvent(
      "onRequest",
      mapOf(
        "from" to from,
        "names" to files.take(3).map { it.name },
        "count" to count,
        "size" to total.toDouble()
      )
    )
    val answer = queue.poll(ACCEPT_SECONDS, TimeUnit.SECONDS)
    decision = null

    if (answer != true) {
      output.writeUTF("Receiver ne accept nahi kiya")
      if (answer == null) sendError("Request ka time khatam ho gaya")
      return
    }
    output.writeUTF("OK")

    val batch = Batch("receive", total, count)
    var received = 0
    var skipped = 0
    var failed = 0

    for ((index, file) in files.withIndex()) {
      batch.file(index, file.name)

      if (store.has(file.hash, file.size)) {
        output.writeLong(-1)
        batch.add(file.size, false)
        skipped++
        continue
      }

      val part = store.partial(file.hash)
      if (part.length() > file.size) part.delete()
      val have = part.length()

      val digest = sha256()
      if (have > 0) part.inputStream().use { feed(it, digest) }
      output.writeLong(have)
      output.flush()
      batch.add(have, false)

      FileOutputStream(part, true).use { copy(input, it, file.size - have, batch, digest) }

      if (digest.hex() == file.hash) {
        store.publish(part, file.name, file.hash)
        output.writeUTF("DONE")
        received++
      } else {
        part.delete()
        output.writeUTF("BAD")
        failed++
      }
    }

    sendEvent("onReceived", mapOf("received" to received, "skipped" to skipped, "failed" to failed))
  }

  private fun sendError(message: String) {
    sendEvent("onReceiveError", mapOf("message" to message))
  }

  // Bheje gaye naam se folder ke bahar likhna mumkin na ho
  private fun safeName(raw: String): String =
    raw.substringAfterLast('/')
      .substringAfterLast('\\')
      .replace(Regex("[\\u0000-\\u001f:*?\"<>|]"), "_")
      .trim()
      .trimStart('.')
      .takeLast(120)
      .ifEmpty { "file" }

  // ---------- Send ----------

  private fun describe(uri: Uri): Source {
    var name = "file"
    var size = -1L
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
    context.contentResolver.query(uri, columns, null, null, null)?.use { cursor ->
      if (cursor.moveToFirst()) {
        name = cursor.getString(0) ?: name
        if (!cursor.isNull(1)) size = cursor.getLong(1)
      }
    }
    if (size < 0) throw IOException("$name ka size pata nahi chala")
    return Source(uri, name, size)
  }

  private fun open(uri: Uri): InputStream =
    context.contentResolver.openInputStream(uri) ?: throw IOException("File khul nahi paayi")

  private fun sendFiles(uris: List<Uri>, pairing: Map<String, String>): Map<String, Int> {
    val ip = pairing["ip"] ?: throw IOException("QR adhoora hai")
    val token = pairing["token"] ?: throw IOException("QR adhoora hai")
    val fp = pairing["fp"] ?: throw IOException("QR adhoora hai")

    // QR se internet wale kisi address par file na jaaye
    if (!IPV4.matches(ip) || !InetAddress.getByName(ip).isSiteLocalAddress) {
      throw IOException("Yeh local network ka address nahi hai")
    }
    if (uris.size !in 1..MAX_FILES) throw IOException("Ek baar mein $MAX_FILES files tak")

    val files = uris.map { describe(it) }
    val total = files.sumOf { it.size }

    // Connect karne se pehle har file ka hash
    val check = Batch("check", total, files.size)
    val hashes = files.mapIndexed { index, file ->
      check.file(index, file.name)
      val digest = sha256()
      val read = open(file.uri).use { feed(it, digest, check) }
      if (read != file.size) throw IOException("${file.name} badal gayi hai")
      digest.hex()
    }

    var sent = 0
    var skipped = 0
    var failed = 0
    val link = DirectClient(context)
    client = link

    try {
      if (cancelled) throw IOException("Roka gaya")
      val ssid = pairing["ssid"]
      val network = if (ssid != null) link.join(ssid, pairing["pass"].orEmpty()) else null

      val connection = Tls.connect(fp, ip, PORT, network) {
        outgoing = it
        if (cancelled) throw IOException("Roka gaya")
      }

      connection.use { socket ->
        socket.soTimeout = NORMAL_TIMEOUT
        socket.startHandshake()
        val input = DataInputStream(socket.inputStream)
        val output = DataOutputStream(socket.outputStream)

        output.writeUTF(MAGIC)
        output.writeUTF(token)
        output.writeUTF(Build.MODEL)
        output.writeInt(files.size)
        files.forEachIndexed { index, file ->
          output.writeUTF(file.name)
          output.writeLong(file.size)
          output.writeUTF(hashes[index])
        }
        output.flush()

        // Receiver ke Accept dabane ka intezaar
        socket.soTimeout = ((ACCEPT_SECONDS + 15) * 1000).toInt()
        val reply = input.readUTF()
        if (reply != "OK") throw IOException(reply)
        socket.soTimeout = LONG_TIMEOUT

        val batch = Batch("send", total, files.size)
        for ((index, file) in files.withIndex()) {
          batch.file(index, file.name)
          val offset = input.readLong()

          if (offset < 0) {
            batch.add(file.size, false)
            skipped++
            continue
          }
          if (offset > file.size) throw IOException("Receiver ka jawab galat hai")
          batch.add(offset, false)

          open(file.uri).use {
            skip(it, offset)
            copy(it, output, file.size - offset, batch, null)
          }
          output.flush()

          if (input.readUTF() == "DONE") sent++ else failed++
        }
      }
    } finally {
      link.leave()
    }

    return mapOf("sent" to sent, "skipped" to skipped, "failed" to failed)
  }

  // ---------- Streams ----------

  // Poori stream ko hash mein daalta hai aur bytes ginta hai
  private fun feed(input: InputStream, digest: MessageDigest, batch: Batch? = null): Long {
    val buffer = ByteArray(BUFFER)
    var count = 0L
    while (true) {
      if (batch != null && cancelled) throw IOException("Roka gaya")
      val read = input.read(buffer)
      if (read == -1) break
      digest.update(buffer, 0, read)
      count += read
      batch?.add(read.toLong(), false)
    }
    return count
  }

  private fun skip(input: InputStream, bytes: Long) {
    val buffer = ByteArray(BUFFER)
    var left = bytes
    while (left > 0) {
      val read = input.read(buffer, 0, minOf(BUFFER.toLong(), left).toInt())
      if (read == -1) throw IOException("File badal gayi hai")
      left -= read
    }
  }

  private fun copy(
    input: InputStream,
    output: OutputStream,
    length: Long,
    batch: Batch,
    digest: MessageDigest?
  ) {
    val buffer = ByteArray(BUFFER)
    var left = length
    while (left > 0) {
      if (batch.phase == "send" && cancelled) throw IOException("Roka gaya")
      val read = input.read(buffer, 0, minOf(BUFFER.toLong(), left).toInt())
      if (read == -1) throw IOException("Connection beech mein toot gaya")
      output.write(buffer, 0, read)
      digest?.update(buffer, 0, read)
      left -= read
      batch.add(read.toLong(), true)
    }
    output.flush()
  }

  private inner class Batch(val phase: String, val total: Long, val count: Int) {
    private var done = 0L
    private var moved = 0L
    private var index = 0
    private var name = ""
    private var lastEvent = 0L

    fun file(newIndex: Int, newName: String) {
      index = newIndex
      name = newName
    }

    fun add(bytes: Long, transferred: Boolean) {
      done += bytes
      if (transferred) moved += bytes

      val now = System.currentTimeMillis()
      if (now - lastEvent < 200 && done < total) return
      lastEvent = now
      sendEvent(
        "onProgress",
        mapOf(
          "phase" to phase,
          "name" to name,
          "index" to index,
          "count" to count,
          "done" to done.toDouble(),
          "total" to total.toDouble(),
          "moved" to moved.toDouble()
        )
      )
    }
  }
}