// Safari'nin "chrome" adi geri cagirmali calisabilir; kod soz (promise) bekler.
if (globalThis.browser?.runtime) try { globalThis.chrome = globalThis.browser; } catch { /* salt okunursa oldugu gibi kalir */ }
