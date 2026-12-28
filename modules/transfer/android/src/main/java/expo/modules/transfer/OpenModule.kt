package expo.modules.transfer

import android.content.ClipData
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.MediaStore
import android.provider.OpenableColumns
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

private const val HANDLED = "myplayer.handled"

class OpenModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Open")
    Events("onOpen")

    Function("takeInitial") {
      appContext.currentActivity?.intent?.let { read(it) }
    }

    OnNewIntent { intent ->
      read(intent)?.let { sendEvent("onOpen", it) }
    }

    AsyncFunction("videoShape") { uri: String ->
      shapeOf(uri)
    }

    AsyncFunction("share") { id: String, kind: String ->
      share(id, kind)
    }

    AsyncFunction("fileSize") { id: String, kind: String ->
      sizeOf(id, kind)
    }
  }

  private fun mediaUri(id: String, kind: String): Uri? {
    val number = id.toLongOrNull() ?: return null
    val collection =
      if (kind == "audio") MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
      else MediaStore.Video.Media.EXTERNAL_CONTENT_URI
    return ContentUris.withAppendedId(collection, number)
  }

  private fun share(id: String, kind: String): Boolean {
    val uri = mediaUri(id, kind) ?: return false
    val activity = appContext.currentActivity ?: return false
    val send = Intent(Intent.ACTION_SEND).apply {
      type = if (kind == "audio") "audio/*" else "video/*"
      putExtra(Intent.EXTRA_STREAM, uri)
      clipData = ClipData.newRawUri("", uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    activity.startActivity(Intent.createChooser(send, "Share karo"))
    return true
  }

  private fun sizeOf(id: String, kind: String): Double? {
    val uri = mediaUri(id, kind) ?: return null
    val context = appContext.reactContext ?: return null
    return context.contentResolver
      .query(uri, arrayOf(MediaStore.MediaColumns.SIZE), null, null, null)
      ?.use { if (it.moveToFirst()) it.getLong(0).toDouble() else null }
  }

  private fun read(intent: Intent): Map<String, String>? {
    if (intent.action != Intent.ACTION_VIEW) return null
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return null
    if (intent.getBooleanExtra(HANDLED, false)) return null

    val uri = intent.data ?: return null
    if (uri.scheme != "content" && uri.scheme != "file") return null

    val context = appContext.reactContext ?: return null
    val type = intent.type ?: context.contentResolver.getType(uri) ?: return null
    val kind = when {
      type.startsWith("video/") -> "video"
      type.startsWith("audio/") -> "audio"
      else -> return null
    }

    intent.putExtra(HANDLED, true)
    return mapOf("uri" to uri.toString(), "name" to nameOf(context, uri), "kind" to kind)
  }

  private fun nameOf(context: Context, uri: Uri): String {
    if (uri.scheme == "content") {
      runCatching {
        context.contentResolver
          .query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
          ?.use { if (it.moveToFirst()) it.getString(0) else null }
      }.getOrNull()?.let { return it }
    }
    return uri.lastPathSegment ?: "file"
  }

  private fun shapeOf(uri: String): String? {
    val context = appContext.reactContext ?: return null
    val retriever = MediaMetadataRetriever()
    try {
      if (uri.startsWith("file://")) {
        val raw = uri.removePrefix("file://")
        retriever.setDataSource(if (File(raw).exists()) raw else Uri.decode(raw))
      } else {
        retriever.setDataSource(context, Uri.parse(uri))
      }

      fun number(key: Int) = retriever.extractMetadata(key)?.toIntOrNull()

      var width = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH) ?: return null
      var height = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT) ?: return null
      val rotation = number(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION) ?: 0

      if (rotation == 90 || rotation == 270) {
        width = height.also { height = width }
      }
      return if (width >= height) "landscape" else "portrait"
    } catch (e: Exception) {
      return null
    } finally {
      retriever.release()
    }
  }
}