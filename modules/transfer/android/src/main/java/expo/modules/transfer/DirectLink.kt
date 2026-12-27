package expo.modules.transfer

import android.annotation.SuppressLint
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.net.wifi.WifiNetworkSpecifier
import android.net.wifi.p2p.WifiP2pConfig
import android.net.wifi.p2p.WifiP2pManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import java.io.IOException
import java.net.Inet4Address
import java.net.NetworkInterface
import java.security.SecureRandom
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

data class DirectNetwork(val ssid: String, val pass: String, val ip: String)

private const val HELP =
  "Direct network nahi bana. Wi-Fi on karo, phone ka hotspot band karo (Android 12 tak Location bhi on)"

internal fun privateAddresses(): List<String> =
  NetworkInterface.getNetworkInterfaces()?.toList().orEmpty()
    .filter { it.isUp && !it.isLoopback }
    // Mobile data aur VPN wale address par doosra phone nahi pahunch sakta
    .filter { card ->
      listOf("rmnet", "ccmni", "pdp", "tun", "dummy").none { card.name.contains(it) }
    }
    .sortedByDescending {
      it.name.startsWith("wlan") || it.name.startsWith("swlan") || it.name.startsWith("ap")
    }
    .flatMap { it.inetAddresses.toList() }
    .filter { it is Inet4Address && it.isSiteLocalAddress }
    .mapNotNull { it.hostAddress }

private fun randomText(length: Int): String {
  val chars = "abcdefghjkmnpqrstuvwxyz23456789"
  val random = SecureRandom()
  return (1..length).map { chars[random.nextInt(chars.length)] }.joinToString("")
}

private fun listener(onDone: (Boolean) -> Unit) = object : WifiP2pManager.ActionListener {
  override fun onSuccess() = onDone(true)
  override fun onFailure(reason: Int) = onDone(false)
}

// Receiver: apna network banata hai (Android 10+)
@SuppressLint("MissingPermission", "NewApi")
class DirectHost(private val context: Context) {
  private val handler = Handler(Looper.getMainLooper())
  private var manager: WifiP2pManager? = null
  private var channel: WifiP2pManager.Channel? = null
  private var reservation: WifiManager.LocalOnlyHotspotReservation? = null
  private var ready: ((DirectNetwork) -> Unit)? = null
  private var error: ((String) -> Unit)? = null
  @Volatile private var stopped = false

  fun start(onReady: (DirectNetwork) -> Unit, onError: (String) -> Unit) {
    ready = onReady
    error = onError
    handler.post {
      try {
        startWifiDirect()
      } catch (e: Exception) {
        startHotspot()
      }
    }
  }

  fun stop() {
    stopped = true
    handler.post {
      fail("Band kar diya")
      reservation?.close()
      reservation = null
      val currentManager = manager
      val currentChannel = channel
      manager = null
      channel = null
      if (currentManager != null && currentChannel != null) {
        currentManager.removeGroup(currentChannel, listener { currentChannel.close() })
      }
    }
  }

  private fun succeed(network: DirectNetwork) {
    val callback = ready ?: return
    ready = null
    error = null
    callback(network)
  }

  private fun fail(message: String) {
    val callback = error ?: return
    ready = null
    error = null
    callback(message)
  }

  private fun startWifiDirect() {
    if (stopped) return
    val p2p = context.getSystemService(Context.WIFI_P2P_SERVICE) as? WifiP2pManager
    val link = p2p?.initialize(context, Looper.getMainLooper(), null)
    if (p2p == null || link == null) {
      startHotspot()
      return
    }
    manager = p2p
    channel = link

    val ssid = "DIRECT-mp-${randomText(6)}"
    val pass = randomText(12)
    val config = WifiP2pConfig.Builder()
      .setNetworkName(ssid)
      .setPassphrase(pass)
      .build()

    // Purana group bacha ho to pehle hatao
    p2p.removeGroup(link, listener {
      if (!stopped) {
        try {
          p2p.createGroup(link, config, listener { created ->
            if (created) waitForGroup(p2p, link, ssid, pass, 0) else startHotspot()
          })
        } catch (e: Exception) {
          startHotspot()
        }
      }
    })
  }

  private fun waitForGroup(
    p2p: WifiP2pManager,
    link: WifiP2pManager.Channel,
    ssid: String,
    pass: String,
    attempt: Int
  ) {
    if (stopped) return
    p2p.requestGroupInfo(link) { group ->
      when {
        group?.isGroupOwner == true -> succeed(DirectNetwork(ssid, pass, "192.168.49.1"))
        attempt < 10 -> handler.postDelayed(
          { waitForGroup(p2p, link, ssid, pass, attempt + 1) },
          500
        )
        else -> startHotspot()
      }
    }
  }

  private fun startHotspot() {
    if (stopped) return
    val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
    val before = privateAddresses().toSet()

    val callback = object : WifiManager.LocalOnlyHotspotCallback() {
      override fun onStarted(result: WifiManager.LocalOnlyHotspotReservation) {
        if (stopped) {
          result.close()
          return
        }
        reservation = result
        val (ssid, pass) = credentials(result)
        if (ssid == null || pass == null) fail(HELP) else waitForAddress(before, ssid, pass, 0)
      }

      override fun onFailed(reason: Int) = fail(HELP)
    }

    try {
      wifi.startLocalOnlyHotspot(callback, handler)
    } catch (e: Exception) {
      fail(HELP)
    }
  }

  @Suppress("DEPRECATION")
  private fun credentials(
    result: WifiManager.LocalOnlyHotspotReservation
  ): Pair<String?, String?> =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val config = result.softApConfiguration
      config.ssid to config.passphrase
    } else {
      val config = result.wifiConfiguration
      config?.SSID to config?.preSharedKey
    }

  private fun waitForAddress(before: Set<String>, ssid: String, pass: String, attempt: Int) {
    if (stopped) return
    val ip = privateAddresses().firstOrNull { it !in before }
    when {
      ip != null -> succeed(DirectNetwork(ssid, pass, ip))
      attempt < 10 -> handler.postDelayed(
        { waitForAddress(before, ssid, pass, attempt + 1) },
        500
      )
      else -> fail(HELP)
    }
  }
}

// Sender: receiver ke network se judta hai
@SuppressLint("MissingPermission", "NewApi")
class DirectClient(context: Context) {
  private val connectivity =
    context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
  private var callback: ConnectivityManager.NetworkCallback? = null
  @Volatile private var latch: CountDownLatch? = null

  fun join(ssid: String, pass: String): Network {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      throw IOException("Direct mode ke liye Android 10 ya upar chahiye")
    }
    leave()

    val done = CountDownLatch(1)
    latch = done
    var found: Network? = null

    val specifier = WifiNetworkSpecifier.Builder()
      .setSsid(ssid)
      .setWpa2Passphrase(pass)
      .build()
    val request = NetworkRequest.Builder()
      .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
      .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
      .setNetworkSpecifier(specifier)
      .build()

    val networkCallback = object : ConnectivityManager.NetworkCallback() {
      override fun onAvailable(network: Network) {
        found = network
        done.countDown()
      }

      override fun onUnavailable() {
        done.countDown()
      }
    }
    callback = networkCallback
    connectivity.requestNetwork(request, networkCallback, 60_000)

    done.await(65, TimeUnit.SECONDS)
    return found ?: throw IOException("Receiver ke network se connect nahi ho paaye")
  }

  fun cancel() {
    latch?.countDown()
  }

  fun leave() {
    callback?.let {
      try {
        connectivity.unregisterNetworkCallback(it)
      } catch (e: IllegalArgumentException) {
        // pehle hi hat chuka hai
      }
    }
    callback = null
  }
}