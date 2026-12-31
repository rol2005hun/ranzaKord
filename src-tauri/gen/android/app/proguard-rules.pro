-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class dev.ranzak.kord.MainActivity$UpdaterInterface {
    public *;
}
-keep class dev.ranzak.kord.MainActivity$MediaInterface {
    public *;
}
