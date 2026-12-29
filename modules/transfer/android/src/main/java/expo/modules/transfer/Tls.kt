package expo.modules.transfer

import android.net.Network
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.cert.CertificateException
import java.security.cert.X509Certificate
import java.security.spec.ECGenParameterSpec
import javax.net.ssl.KeyManagerFactory
import javax.net.ssl.SSLEngine
import javax.net.ssl.X509ExtendedKeyManager
import java.security.Principal
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLServerSocket
import javax.net.ssl.SSLSocket
import javax.net.ssl.X509TrustManager

// Always serve the key of one alias, so the two transfer keys never mix
private class FixedKey(private val base: X509ExtendedKeyManager, private val alias: String) :
  X509ExtendedKeyManager() {
  override fun chooseServerAlias(type: String, issuers: Array<Principal>?, socket: Socket?) =
    if (type.startsWith("EC")) alias else null
  override fun chooseEngineServerAlias(type: String, issuers: Array<Principal>?, engine: SSLEngine?) =
    if (type.startsWith("EC")) alias else null
  override fun getServerAliases(type: String, issuers: Array<Principal>?) = arrayOf(alias)
  override fun getClientAliases(type: String, issuers: Array<Principal>?): Array<String>? = null
  override fun chooseClientAlias(types: Array<String>?, issuers: Array<Principal>?, socket: Socket?): String? = null
  override fun getCertificateChain(name: String) = base.getCertificateChain(name)
  override fun getPrivateKey(name: String) = base.getPrivateKey(name)
}

object Tls {
  private const val STORE = "AndroidKeyStore"
  private const val ALIAS = "myplayer-transfer"
  private val VERSIONS = setOf("TLSv1.3", "TLSv1.2")

  private fun fingerprint(certificate: ByteArray): String =
    MessageDigest.getInstance("SHA-256")
      .digest(certificate)
      .joinToString("") { "%02x".format(it) }

  // Har receive session ke liye nayi key aur certificate
  fun createServer(port: Int, alias: String = ALIAS, fresh: Boolean = true): Pair<SSLServerSocket, String> {
    val store = KeyStore.getInstance(STORE).apply { load(null) }
    if (fresh && store.containsAlias(alias)) store.deleteEntry(alias)
    if (!store.containsAlias(alias)) {
    val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
      .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
      .setDigests(
        KeyProperties.DIGEST_NONE,
        KeyProperties.DIGEST_SHA256,
        KeyProperties.DIGEST_SHA384,
        KeyProperties.DIGEST_SHA512
      )
      .build()
    val generator = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STORE)
    generator.initialize(spec)
    generator.generateKeyPair()
    }

    val keys = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm())
    keys.init(store, null)
    val context = SSLContext.getInstance("TLS")
    val base = keys.keyManagers.filterIsInstance<X509ExtendedKeyManager>().first()
    context.init(arrayOf(FixedKey(base, alias)), null, null)

    val server = context.serverSocketFactory.createServerSocket() as SSLServerSocket
    server.reuseAddress = true
    server.enabledProtocols = server.supportedProtocols.filter { it in VERSIONS }.toTypedArray()
    server.bind(InetSocketAddress(port))

    return server to fingerprint(store.getCertificate(alias).encoded)
  }

  // Sirf wahi certificate chalega jiska fingerprint QR mein aaya.
  // network diya ho to connection usi Wi-Fi se jaata hai.
  fun connect(
    expected: String,
    ip: String,
    port: Int,
    network: Network?,
    onSocket: (Socket) -> Unit
  ): SSLSocket {
    val pinned = object : X509TrustManager {
      override fun checkClientTrusted(chain: Array<X509Certificate>, authType: String) {
        throw CertificateException("Not supported")
      }

      override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String) {
        val certificate = chain.firstOrNull() ?: throw CertificateException("No certificate")
        val actual = fingerprint(certificate.encoded)
        if (!MessageDigest.isEqual(actual.toByteArray(), expected.toByteArray())) {
          throw CertificateException("Receiver ki pehchaan match nahi hui")
        }
      }

      override fun getAcceptedIssuers(): Array<X509Certificate> = arrayOf()
    }

    val context = SSLContext.getInstance("TLS")
    context.init(null, arrayOf(pinned), null)

    var last: IOException? = null
    repeat(3) {
      val raw = network?.socketFactory?.createSocket() ?: Socket()
      onSocket(raw)
      try {
        raw.connect(InetSocketAddress(ip, port), 8000)
        val socket = context.socketFactory.createSocket(raw, ip, port, true) as SSLSocket
        socket.enabledProtocols =
          socket.supportedProtocols.filter { it in VERSIONS }.toTypedArray()
        return socket
      } catch (e: IOException) {
        raw.close()
        last = e
        Thread.sleep(1000)
      }
    }
    throw last ?: IOException("Connect nahi ho paaye")
  }
}