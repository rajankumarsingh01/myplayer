package expo.modules.transfer

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.media.MediaMuxer
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.nio.ByteBuffer

class ToolsModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("Tools")

    // null matlab ho gaya, warna error ka message
    AsyncFunction("trim") Coroutine { id: String, name: String, startMs: Double, endMs: Double ->
      withContext(Dispatchers.IO) {
        export(id, "$name.mp4", "video", (startMs * 1000).toLong(), (endMs * 1000).toLong(), false)
      }
    }

    AsyncFunction("extractAudio") Coroutine { id: String, name: String ->
      withContext(Dispatchers.IO) {
        export(id, "$name.m4a", "audio", 0L, Long.MAX_VALUE, true)
      }
    }

    AsyncFunction("hide") Coroutine { id: String, kind: String, name: String ->
      withContext(Dispatchers.IO) { hide(id, kind, name) }
    }

    AsyncFunction("exists") { id: String, kind: String ->
      context.contentResolver
        .query(mediaUri(id, kind), arrayOf(MediaStore.MediaColumns._ID), null, null, null)
        ?.use { it.moveToFirst() } ?: true
    }

    AsyncFunction("privateList") {
      listOf("video", "audio").flatMap { kind ->
        folder(kind).listFiles().orEmpty()
          .filter { !it.name.endsWith(".part") }
          .sortedByDescending { it.lastModified() }
          .map {
            mapOf(
              "name" to it.name,
              "uri" to Uri.fromFile(it).toString(),
              "kind" to kind,
              "size" to it.length().toDouble()
            )
          }
      }
    }

    AsyncFunction("removePrivate") { kind: String, name: String ->
      privateFile(kind, name).delete()
    }

    AsyncFunction("restore") Coroutine { kind: String, name: String ->
      withContext(Dispatchers.IO) {
        runCatching {
          val file = privateFile(kind, name)
          val mime = MimeTypeMap.getSingleton()
            .getMimeTypeFromExtension(file.extension.lowercase())
            ?: if (kind == "audio") "audio/mpeg" else "video/mp4"
          publish(file, name, mime, kind)
          file.delete()
        }.isSuccess
      }
    }
  }

  private fun mediaUri(id: String, kind: String): Uri {
    val collection =
      if (kind == "audio") MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
      else MediaStore.Video.Media.EXTERNAL_CONTENT_URI
    return ContentUris.withAppendedId(collection, id.toLong())
  }

  private fun folder(kind: String): File {
    val safe = if (kind == "audio") "audio" else "video"
    return File(context.filesDir, "private/$safe").apply { mkdirs() }
  }

  private fun privateFile(kind: String, name: String) = File(folder(kind), File(name).name)

  private fun unique(folder: File, name: String): File {
    var file = File(folder, name)
    var number = 1
    val base = name.substringBeforeLast('.')
    val extension = name.substringAfterLast('.', "")
    while (file.exists()) {
      file = File(folder, "$base ($number).$extension")
      number++
    }
    return file
  }

  private fun hide(id: String, kind: String, name: String): String? {
    val target = unique(folder(kind), File(name).name)
    val part = File(target.path + ".part")
    return try {
      val source = mediaUri(id, kind)
      val expected = context.contentResolver.openFileDescriptor(source, "r")!!.use { it.statSize }
      context.contentResolver.openInputStream(source)!!.use { input ->
        part.outputStream().use { output -> input.copyTo(output) }
      }
      check(expected < 0 || part.length() == expected)
      check(part.renameTo(target))
      target.name
    } catch (e: Exception) {
      part.delete()
      null
    }
  }

  private fun export(
    id: String,
    name: String,
    kind: String,
    startUs: Long,
    endUs: Long,
    audioOnly: Boolean
  ): String? {
    val temp = File.createTempFile("export", ".mp4", context.cacheDir)
    return try {
      remux(mediaUri(id, kind = "video"), temp, startUs, endUs, audioOnly)
      publish(temp, File(name).name, if (kind == "audio") "audio/mp4" else "video/mp4", kind)
      null
    } catch (e: Exception) {
      "Nahi ban paaya. Ho sakta hai is video ka format support na ho ya jagah kam ho."
    } finally {
      temp.delete()
    }
  }

  private fun remux(source: Uri, target: File, startUs: Long, endUs: Long, audioOnly: Boolean) {
    val extractor = MediaExtractor()
    var muxer: MediaMuxer? = null
    try {
      extractor.setDataSource(context, source, null)
      val output = MediaMuxer(target.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
      muxer = output

      val tracks = mutableMapOf<Int, Int>()
      var size = 4 * 1024 * 1024
      for (i in 0 until extractor.trackCount) {
        val format = extractor.getTrackFormat(i)
        val mime = format.getString(MediaFormat.KEY_MIME) ?: continue
        val wanted = mime.startsWith("audio/") || (!audioOnly && mime.startsWith("video/"))
        if (!wanted) continue
        tracks[i] = output.addTrack(format)
        extractor.selectTrack(i)
        if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) {
          size = maxOf(size, format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE))
        }
        if (audioOnly) break
      }
      check(tracks.isNotEmpty())

      if (!audioOnly) {
        val retriever = MediaMetadataRetriever()
        try {
          retriever.setDataSource(context, source)
          retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)
            ?.toIntOrNull()
            ?.let { output.setOrientationHint(it) }
        } finally {
          retriever.release()
        }
      }

      output.start()
      extractor.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
      val base = extractor.sampleTime.coerceAtLeast(0)
      val buffer = ByteBuffer.allocate(size)
      val info = MediaCodec.BufferInfo()
      val finished = mutableSetOf<Int>()

      while (finished.size < tracks.size) {
        val index = extractor.sampleTrackIndex
        if (index < 0) break
        val time = extractor.sampleTime
        if (time > endUs) {
          finished.add(index)
          extractor.advance()
          continue
        }
        val length = extractor.readSampleData(buffer, 0)
        if (length < 0) break
        val key = extractor.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0
        info.set(0, length, (time - base).coerceAtLeast(0), if (key) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
        output.writeSampleData(tracks.getValue(index), buffer, info)
        extractor.advance()
      }
      output.stop()
    } finally {
      extractor.release()
      runCatching { muxer?.release() }
    }
  }

  private fun publish(source: File, name: String, mime: String, kind: String) {
    val directory =
      if (kind == "audio") Environment.DIRECTORY_MUSIC else Environment.DIRECTORY_MOVIES

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val volume = MediaStore.VOLUME_EXTERNAL_PRIMARY
      val collection =
        if (kind == "audio") MediaStore.Audio.Media.getContentUri(volume)
        else MediaStore.Video.Media.getContentUri(volume)
      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, name)
        put(MediaStore.MediaColumns.MIME_TYPE, mime)
        put(MediaStore.MediaColumns.RELATIVE_PATH, "$directory/MyPlayer")
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
      val resolver = context.contentResolver
      val uri = requireNotNull(resolver.insert(collection, values))
      try {
        resolver.openOutputStream(uri)!!.use { output ->
          source.inputStream().use { it.copyTo(output) }
        }
        values.clear()
        values.put(MediaStore.MediaColumns.IS_PENDING, 0)
        resolver.update(uri, values, null, null)
      } catch (e: Exception) {
        resolver.delete(uri, null, null)
        throw e
      }
    } else {
      val folder = File(Environment.getExternalStoragePublicDirectory(directory), "MyPlayer")
      folder.mkdirs()
      val target = unique(folder, name)
      source.copyTo(target)
      MediaScannerConnection.scanFile(context, arrayOf(target.path), arrayOf(mime), null)
    }
  }
}