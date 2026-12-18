(function () {
  'use strict';

  // ========== MOBILE MENU ==========
  var burger = document.querySelector('.site-header__burger');
  var nav = document.querySelector('.site-header__nav');

  if (burger && nav) {
    function closeMenu() {
      nav.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
    }

    burger.addEventListener('click', function () {
      var isOpen = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', String(isOpen));
    });

    // Close menu on nav click
    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    // Escape cierra el menú y devuelve el foco al botón
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        closeMenu();
        burger.focus();
      }
    });

    // Tap/clic afuera del menú lo cierra
    document.addEventListener('click', function (e) {
      if (!nav.classList.contains('is-open')) return;
      if (nav.contains(e.target) || burger.contains(e.target)) return;
      closeMenu();
    });
  }

  // ========== QR CODE ==========
  var qrContainer = document.getElementById('qr-container');
  if (qrContainer && typeof qrcode !== 'undefined') {
    try {
      var qr = qrcode(4, 'M');
      qr.addData('https://qpinta.github.io/#descarga');
      qr.make();
      qrContainer.innerHTML = qr.createImgTag(4, 16); // celda 4, margen 16
    } catch (e) {
      qrContainer.textContent = 'QR no disponible';
    }
  }

  // ========== PLATFORM DETECTION ==========
  var descargaNote = document.getElementById('descarga-note');
  var androidCard = document.getElementById('descarga-android');
  var apkBtn = document.getElementById('descarga-apk-btn');
  var iosCard = document.getElementById('descarga-ios');
  var qrBlock = document.querySelector('.descarga-qr');
  var installDetails = androidCard ? androidCard.querySelector('.descarga-card__details') : null;

  // El link del APK queda oculto hasta terminar la detección (en HTML ya nace con display:none)
  if (apkBtn) apkBtn.style.display = 'none';

  async function detectPlatform() {
    var out = { os: null, arch: null, bitness: null, version: null };

    // Modern path: high-entropy values (never assume ARM64)
    try {
      if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
        var hev = await navigator.userAgentData.getHighEntropyValues(['architecture', 'bitness', 'platformVersion']);
        out.arch = hev.architecture ? String(hev.architecture).toLowerCase() : null;
        out.bitness = hev.bitness ? Number(hev.bitness) : null;
        out.version = hev.platformVersion ? parseFloat(hev.platformVersion) : null;

        var p = String(hev.platform || navigator.userAgentData.platform || '').toLowerCase();
        if (p.indexOf('android') !== -1) out.os = 'android';
        else if (p.indexOf('ios') !== -1) out.os = 'ios';
        else if (p.indexOf('mac') !== -1) out.os = 'mac';
        else if (p.indexOf('windows') !== -1) out.os = 'windows';
        else if (p.indexOf('linux') !== -1 || p.indexOf('chromeos') !== -1) out.os = 'linux';
      }
    } catch (e) {
      /* fallback a UA */
    }

    // Fallback: user agent string
    var ua = navigator.userAgent || '';
    if (/android/i.test(ua) && out.os !== 'android') {
      out = {os:'android', version:null, arch:null, bitness:null};
    }
    if (/iphone|ipad|ipod/i.test(ua)) out.os = 'ios';
    if (out.arch === 'arm' && out.bitness === 64) out.arch = 'arm64';
    if (!out.arch && /x86|i686/i.test(ua)) out.arch = 'x86';
    if (!out.os) {
      if (/android/i.test(ua)) out.os = 'android';
      else if (/iphone|ipad|ipod/i.test(ua)) out.os = 'ios';
      else if (/macintosh|mac os x/i.test(ua)) out.os = 'mac';
      else if (/windows/i.test(ua)) out.os = 'windows';
      else if (/linux/i.test(ua)) out.os = 'linux';
      else out.os = 'unknown';
    }

    // iPadOS 13+ reporta "Macintosh" en el UA: multitouch lo delata
    if (out.os === 'mac' && navigator.maxTouchPoints > 1) out.os = 'ios';

    // Versión de Android desde el UA si falta
    if (out.os === 'android' && !out.version) {
      var m = ua.match(/Android\s+([\d.]+)/i);
      if (m) out.version = parseFloat(m[1]);
    }

    return out;
  }

  async function init() {
    var platform = await detectPlatform();
    var isIOS = platform.os === 'ios';
    var isAndroid = platform.os === 'android';
    var isMobile = isIOS || isAndroid;

    function setNote(text) { if (descargaNote) descargaNote.textContent = text; }
    function show(el, visible) { if (el) el.style.display = visible ? '' : 'none'; }

    // QR solo útil en desktop (oculto en móviles e iOS)
    show(qrBlock, !isMobile);
    // Tarjeta iOS solo en iPhone/iPad (oculta en Android y desktop)
    show(iosCard, isIOS);

    if (isIOS) {
      // Solo tarjeta iOS
      show(androidCard, false);
      setNote('Q Pinta? todavía no está disponible para iPhone ni iPad. Lo estamos preparando.');
    } else if (isAndroid) {
      show(androidCard, true);

      var tooOld = platform.version != null && platform.version < 7;
      var is32 = platform.bitness === 32;
      var badArch = /x86|i686|amd64/.test(platform.arch || '');

      if (tooOld || is32 || badArch) {
        // incompatible: ocultar APK e instrucciones
        show(apkBtn, false);
        show(installDetails, false);
        if (tooOld) {
          setNote('Detectamos Android ' + platform.version + '. Q Pinta? necesita Android 7.0 o más nuevo.');
        } else if (is32) {
          setNote('Detectamos un dispositivo de 32 bits. El APK es para ARM64 de 64 bits.');
        } else {
          setNote('Detectamos un procesador ' + platform.arch + '. El APK es para ARM64, así que quizá no funcione.');
        }
      } else if (platform.arch === 'arm64' && platform.version >= 7) {
        // ARM64 confirmado: habilitar descarga
        show(apkBtn, true);
        show(installDetails, true);
        setNote('Tu dispositivo aparece como ARM64 de 64 bits con Android ' + (platform.version || '7+') + '. Descargá el APK e instalalo.');
      } else {
        // Android con arquitectura desconocida: mostrar advertencia, habilitar el APK recién ahora que terminó la detección
        show(apkBtn, true);
        show(installDetails, true);
        setNote('No pudimos confirmar la arquitectura de tu dispositivo. El APK es para Android 7.0 o más nuevo con ARM64. Si tu celular es más antiguo, de 32 bits o x86, puede que no funcione.');
      }
    } else {
      // Desktop: solo QR y requisitos, sin APK
      show(androidCard, true);
      show(apkBtn, false);
      show(installDetails, false);
      setNote('Escaneá el código QR desde tu celular Android 7.0 o más nuevo con ARM64 para bajar el APK.');
    }

    // Hero download button: no se modifica ni su opacidad ni su texto en ningún caso (tampoco en iOS)
  }

  init();
})();
