package expo.modules.transfer

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import java.io.File
import java.io.IOException

private const val PARTIAL_AGE_MS = 7L * 24 * 60 * 60 * 1000

class ReceivedFiles(private val context: Context) {
  private val history = context.getSharedPreferences("transfer-received", Context.MODE_PRIVATE)
  private val base = context.getExternalFilesDir(null) ?: context.filesDir
  private val partialDir = File(base, "partial")

  // hash pehle hi check ho chuka hota hai, isliye file naam safe hai
  fun partial(hash: String): File {
    partialDir.mkdirs()
    return File(partialDir, "$hash.part")
  }

  fun freeBytes(): Long = StatFs(base.path).availableBytes

  fun deleteOldPartials() {
    val limit = System.currentTimeMillis() - PARTIAL_AGE_MS
    partialDir.listFiles()?.filter { it.lastModified() < limit }?.forEach { it.delete() }
  }

  fun has(hash: String, size: Long): Boolean {
    val saved = history.getString(hash, null) ?: return false
    return try {
      context.contentResolver.openFileDescriptor(Uri.parse(saved), "r")
        ?.use { it.statSize == size } ?: false
    } catch (e: Exception) {
      false
    }
  }

  // Verify ho chuki file ko Downloads mein rakhta hai
  fun publish(part: File, name: String, hash: String) {
    val uri = if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      val dir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: context.filesDir
      val target = File(dir, "${System.currentTimeMillis()}-$name")
      part.copyTo(target)
      Uri.fromFile(target)
    } else {
      publishToDownloads(part, name)
    }
    history.edit().putString(hash, uri.toString()).apply()
    part.delete()
  }

  private fun publishToDownloads(part: File, name: String): Uri {
    val resolver = context.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.Downloads.DISPLAY_NAME, name)
      put(MediaStore.Downloads.MIME_TYPE, mimeOf(name))
      put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MyPlayer")
      put(MediaStore.Downloads.IS_PENDING, 1)
    }
    val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
      ?: throw IOException("Could not create the file")

    try {
      val output = resolver.openOutputStream(uri) ?: throw IOException("Could not open the file")
      output.use { target -> part.inputStream().use { it.copyTo(target) } }
      val done = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
      resolver.update(uri, done, null, null)
    } catch (e: Exception) {
      resolver.delete(uri, null, null)
      throw e
    }
    return uri
  }

  private fun mimeOf(name: String): String =
    MimeTypeMap.getSingleton()
      .getMimeTypeFromExtension(name.substringAfterLast('.', "").lowercase())
      ?: "application/octet-stream"
}