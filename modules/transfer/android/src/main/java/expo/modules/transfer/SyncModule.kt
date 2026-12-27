package expo.modules.transfer

import android.graphics.Bitmap
import android.graphics.Color
import android.util.Base64
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.IOException
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import javax.net.ssl.SSLSocket
import kotlin.concurrent.thread

private const val SYNC_PORT = 49522
private const val SYNC_MAGIC = "MYSYNC1"
private const val MAX_PEERS = 4
private val PRIVATE_IPV4 = Regex("^(\\d{1,3}\\.){3}\\d{1,3}$")

private class Peer(private val socket: Socket, private val output: DataOutputStream) {
  private val sender = Executors.newSingleThreadExecutor()

  fun send(data: String) {
    try {
      sender.execute {
        try {
          output.writeUTF(data)
          output.flush()
        } catch (e: IOException) {
          socket.close()
        }
      }
    } catch (e: RejectedExecutionException) {
      // peer band ho chuka hai
    }
  }

  fun close() {
    sender.shutdownNow()
    socket.close()
  }
}

class SyncModule : Module() {
  private val peers = CopyOnWriteArrayList<Peer>()
  @Volatile private var server: ServerSocket? = null
  @Volatile private var guest: Socket? = null
  @Volatile private var session = 0

  override fun definition() = ModuleDefinition {
    Name("Sync")

    Events("onPeers", "onMessage", "onClosed")

    AsyncFunction("startHost") { promise: Promise ->
      shutdown()
      val id = session
      thread { host(id, promise) }
      Unit
    }

    AsyncFunction("join") { ip: String, token: String, fp: String, promise: Promise ->
      shutdown()
      val id = session
      thread { follow(id, ip, token, fp, promise) }
      Unit
    }

    Function("broadcast") { data: String ->
      peers.forEach { it.send(data) }
      Unit
    }

    Function("stop") {
      shutdown()
      Unit
    }

    OnDestroy {
      shutdown()
    }
  }

  private fun shutdown() {
    session++
    server?.close()
    server = null
    guest?.close()
    guest = null
    peers.forEach { it.close() }
    peers.clear()
  }

  private fun emitPeers() {
    sendEvent("onPeers", mapOf("count" to peers.size))
  }

  // ---------- Host ----------

  private fun host(id: Int, promise: Promise) {
    try {
      val ip = privateAddresses().firstOrNull() ?: throw IOException("Pehle Wi-Fi se connect karo")
      if (id != session) throw IOException("Band kar diya")
      val (socket, fp) = Tls.createServer(SYNC_PORT)
      server = socket

      val bytes = ByteArray(16)
      SecureRandom().nextBytes(bytes)
      val token = bytes.joinToString("") { "%02x".format(it) }

      val payload = JSONObject()
        .put("v", "watch1")
        .put("ip", ip)
        .put("token", token)
        .put("fp", fp)
        .toString()

      thread {
        while (!socket.isClosed) {
          try {
            val client = socket.accept() as SSLSocket
            thread { serve(client, token) }
          } catch (e: IOException) {
            // server band hua ya handshake fail
          }
        }
      }
      promise.resolve(mapOf("qr" to qrImage(payload)))
    } catch (e: Exception) {
      promise.reject("ERR_HOST", e.message ?: "Host shuru nahi hua", e)
    }
  }

  private fun serve(client: SSLSocket, token: String) {
    var peer: Peer? = null
    try {
      client.soTimeout = 15_000
      val input = DataInputStream(client.inputStream)
      val output = DataOutputStream(client.outputStream)

      if (input.readUTF() != SYNC_MAGIC) return
      if (!MessageDigest.isEqual(input.readUTF().toByteArray(), token.toByteArray())) return
      if (peers.size >= MAX_PEERS) {
        output.writeUTF("Jagah full hai")
        return
      }
      output.writeUTF("OK")
      output.flush()

      val joined = Peer(client, output)
      peer = joined
      peers.add(joined)
      emitPeers()

      // Guest kuch nahi bhejta, yeh sirf disconnect pakadne ke liye hai
      client.soTimeout = 0
      while (true) input.readUTF()
    } catch (e: Exception) {
      // connection band
    } finally {
      peer?.let {
        peers.remove(it)
        it.close()
        emitPeers()
      }
      client.close()
    }
  }

  // ---------- Guest ----------

  private fun follow(id: Int, ip: String, token: String, fp: String, promise: Promise) {
    var joined = false
    try {
      if (!PRIVATE_IPV4.matches(ip) || !InetAddress.getByName(ip).isSiteLocalAddress) {
        throw IOException("Yeh local network ka address nahi hai")
      }
      val connection = Tls.connect(fp, ip, SYNC_PORT, null) {
        guest = it
        if (id != session) throw IOException("Band kar diya")
      }

      connection.use { socket ->
        socket.soTimeout = 15_000
        socket.startHandshake()
        val input = DataInputStream(socket.inputStream)
        val output = DataOutputStream(socket.outputStream)

        output.writeUTF(SYNC_MAGIC)
        output.writeUTF(token)
        output.flush()

        val reply = input.readUTF()
        if (reply != "OK") throw IOException(reply)
        joined = true
        promise.resolve(null)

        socket.soTimeout = 60_000
        while (true) sendEvent("onMessage", mapOf("data" to input.readUTF()))
      }
    } catch (e: Exception) {
      if (!joined) {
        promise.reject("ERR_JOIN", e.message ?: "Join nahi ho paaye", e)
      } else if (id == session) {
        sendEvent("onClosed", mapOf("message" to "Host se connection toot gaya"))
      }
    }
  }

  private fun qrImage(text: String): String {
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
}