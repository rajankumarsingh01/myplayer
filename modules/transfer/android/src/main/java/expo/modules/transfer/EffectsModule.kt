package expo.modules.transfer

import android.media.audiofx.Equalizer
import android.media.audiofx.LoudnessEnhancer
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.sharedobjects.SharedObject
import kotlin.math.abs
import kotlin.math.ln

// JS ke 5 sliders in frequencies (Hz) ke hain
private val REFERENCE = listOf(60.0, 230.0, 910.0, 3600.0, 14000.0)

class EffectsModule : Module() {
  private var session = 0
  private var equalizer: Equalizer? = null
  private var loudness: LoudnessEnhancer? = null

  override fun definition() = ModuleDefinition {
    Name("Effects")

    AsyncFunction("apply") { player: SharedObject, boost: Double, gains: List<Double> ->
      apply(player, boost, gains)
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      release()
    }
  }

  // expo-video par seedha depend na karna pade, isliye reflection
  private fun sessionOf(player: SharedObject): Int {
    val exo = player.javaClass.getMethod("getPlayer").invoke(player) ?: return 0
    val method = Class.forName("androidx.media3.exoplayer.ExoPlayer").getMethod("getAudioSessionId")
    return method.invoke(exo) as Int
  }

  private fun apply(player: SharedObject, boost: Double, gains: List<Double>): Boolean {
    return try {
      val id = sessionOf(player)
      if (id == 0) return false

      if (id != session) {
        release()
        equalizer = Equalizer(0, id)
        loudness = LoudnessEnhancer(id)
        session = id
      }

      equalizer?.let { eq ->
        val range = eq.bandLevelRange
        for (band in 0 until eq.numberOfBands) {
          val hertz = eq.getCenterFreq(band.toShort()) / 1000.0
          val nearest = REFERENCE.indices.minByOrNull { abs(ln(hertz / REFERENCE[it])) } ?: 0
          val level = ((gains.getOrNull(nearest) ?: 0.0) * 100).toInt()
            .coerceIn(range[0].toInt(), range[1].toInt())
          eq.setBandLevel(band.toShort(), level.toShort())
        }
        eq.enabled = gains.any { it != 0.0 }
      }

      loudness?.let {
        // boost 0..100, gain millibel me (100 = +10 dB)
        it.setTargetGain((boost.coerceIn(0.0, 100.0) * 10).toInt())
        it.enabled = boost > 0
      }
      true
    } catch (e: Exception) {
      release()
      false
    }
  }

  private fun release() {
    runCatching { equalizer?.release() }
    runCatching { loudness?.release() }
    equalizer = null
    loudness = null
    session = 0
  }
}