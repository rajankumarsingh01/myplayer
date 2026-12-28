# Google code scanner (ML Kit) ko R8 se bachao
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.internal.mlkit_code_scanner.** { *; }
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
-keep class expo.modules.video.player.VideoPlayer { public *** getPlayer(); }
-keep interface androidx.media3.exoplayer.ExoPlayer { int getAudioSessionId(); }
-keepclassmembers class * implements androidx.media3.exoplayer.ExoPlayer { public int getAudioSessionId(); }
