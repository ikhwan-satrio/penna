// Template MainActivity untuk Android. Dipakai oleh build-android.yaml, yang
// mengganti placeholder package dengan hasil `tauri android init`.
//
// enableEdgeToEdge() membuat konten gambar di belakang poni (status bar) dan
// bibir hp (navigation bar). Android 15+ memaksa edge-to-edge untuk targetSdk
// 35+, jadi satu-satunya jalan adalah menangani WindowInsets.
package {{PACKAGE}}

import android.os.Bundle
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)

    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
      // systemBars = status bar atas + navigation bar bawah (bibir hp),
      // displayCutout = poni. Digabung supaya keduanya ikut dihitung.
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      insets
    }
    ViewCompat.requestApplyInsets(content)
  }
}
