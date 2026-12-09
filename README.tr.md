<div align="center">

# Web Shortcut Handoff

**Zen Browser kısayollarının hangi sitelerde doğrudan web sayfasına bırakılacağını site bazlı yönetin.**

[English](README.md) · **Türkçe**

[![Sürüm](https://img.shields.io/badge/s%C3%BCr%C3%BCm-0.6.0-16833b?style=flat-square)](theme.json)
[![Lisans: MIT](https://img.shields.io/badge/lisans-MIT-2563eb?style=flat-square)](theme.json)
[![Zen Browser](https://img.shields.io/badge/Zen_Browser-Sine_Mod-111827?style=flat-square)](https://github.com/CosmoCreeper/Sine)

</div>

---

## Genel Bakış

Web Shortcut Handoff (`sine-web-shortcut-handoff`), **Zen Browser** için geliştirilmiş bir [Sine](https://github.com/CosmoCreeper/Sine) modudur. Tarayıcı tarafından ayrılmış klavye kısayollarının (`Ctrl+W`, `Ctrl+T`, `Ctrl+N`, `Ctrl+P`, `Ctrl+Shift+P` veya keşfedilen diğer Zen/Firefox/Geliştirici Araçları/Eklenti kısayolları) aktif web sayfasına iletilip iletilmeyeceğini **her site için ayrı ayrı** belirlemenizi sağlar.

Tüm sekmeleri etkileyen tek bir genel kural yerine her site kendi bağımsız kısayol listesini ve açık/duraklatıldı durumunu saklar; sekme değiştirdikçe, sayfa gezdikçe veya Split View odağı değiştikçe otomatik olarak uygulanır.

---

## Özellikler

- **Site bazlı yapılandırma** — `http(s)://host:port`, `file://` ve `moz-extension://<id>` adresleri için ayrı kısayol seçimleri ve aç/kapat durumu.
- **Dinamik kısayol keşfi** — Zen, Firefox, Geliştirici Araçları ve yüklü eklentilerdeki `<key>` tanımlarını (ayrıca `<keyset>` / `about:keyboard` içinde görünmeyen yerleşik `Ctrl+PageUp`/`PageDown` ve `Ctrl+Shift+PageUp`/`PageDown` sekme kısayollarını) otomatik keşfedip iki düzeyli, daraltılabilir gruplar halinde sunar.
- **Tuşa basarak arama ve toplu işlem** — Kısayol, açıklama veya kimliğe göre arayın; arama kutusunun yanındaki `⌨` butonuna basıp doğrudan tuş kombinasyonuyla filtreleyin; seçimleri topluca **Aktif** / **Pasif** yapın veya **JSON** olarak kopyalayın.
- **Site aç/kapat kısayolu** — Ayarlar ekranından atayacağınız özel bir kısayolla (`Ctrl`/`Alt`/`Meta` veya `F1`–`F24`) yalnızca aktif sitedeki paylaşımı tek tuşla açıp kapatın ve sağ altta durum bildirimini görün.
- **Bağımsız genel anahtar** — Ayarlar içindeki **Tüm sitelerde açık** anahtarıyla tüm siteleri geçici olarak duraklatın; site bazlı seçimleriniz bozulmadan korunur.
- **Çift dil desteği (TR / EN)** — Tarayıcı dilini otomatik algılar (`tr*` → Türkçe, diğerleri → English); Ayarlar üzerinden **Otomatik / Türkçe / English** seçimi yapılabilir.

---

## Kurulum

### Sine Mods Üzerinden

1. Zen Browser'a [Sine](https://github.com/CosmoCreeper/Sine) mod yükleyicisini kurun.
2. Sine Mods ayarlarından **Allow JavaScript from unofficial sources** seçeneğini etkinleştirin.
3. Bu depoyu (`lab-murmur-land/sine-web-shortcut-handoff`) Sine Mods üzerinden yükleyin.
4. Zen Browser'ı yeniden başlatın.

### Yerel Kurulum / Güncelleme

Deponun kök dizininde `./install-local.sh` betiğini çalıştırarak modu Zen profillerinize kurabilir veya güncelleyebilirsiniz:

```bash
./install-local.sh
```

Varsayılan Zen Flatpak dizini (`~/.var/app/app.zen_browser.zen/.zen`) yerine belirli bir profili hedeflemek için:

```bash
ZEN_PROFILE_ROOT=/profil/dizini ./install-local.sh
```

Betik sembolik bağlantı kontrollerini yapar, dosyaları hedef dizin yanında hazırlayıp atomik olarak değiştirir, `mods.json` kaydını senkronize eder ve yerel değişikliklerin üzerine yazılmasını önlemek için `"no-updates": true` ayarlar. Güncelleme sonrasında Zen'i yeniden başlatın (veya yeni bir pencere açın).

---

## Kullanım

### Araç Çubuğu İkon Durumları

Gezinti çubuğundaki `⌨` düğmesi aktif sekmenin durumunu renklerle gösterir:

| Renk | Anlamı |
| --- | --- |
| **Yeşil** | Aktif site için kısayol paylaşımı açık. |
| **Gri** | Aktif sitede duraklatıldı veya sayfa desteklenmeyen bir tarayıcı iç sayfası (`about:`, `chrome:` vb.). |
| **Kehribar** | Ayarlar'dan **Tüm sitelerde açık** anahtarı kapatılmış (hiçbir sitede uygulanmaz). |

### Site İçin Kısayol Ayarlama

1. Desteklenen bir sayfaya (`http:`, `https:`, `file://` veya `moz-extension:`) gidin.
2. Araç çubuğundaki `⌨` düğmesine tıklayıp popup menüyü açın.
3. Arama kutusunu kullanın veya yanındaki `⌨` tuşuna tıklayıp klavyeden kısayola basarak listeyi filtreleyin.
4. Bir veya daha fazla kısayolu (ya da grup kutucuklarını) işaretleyip **Aktif** (sayfaya bırak) veya **Pasif** (Zen varsayılanına döndür) düğmesine tıklayın.
5. Üst başlıktaki anahtarı kullanarak seçtiğiniz kısayolları silmeden o site için paylaşımı duraklatıp tekrar açabilirsiniz.

### Ayarlar (`⚙`)

Popup sağ üst köşesindeki dişli ikonuna tıklayarak Ayarlar ekranını açabilirsiniz:

- **Tüm sitelerde açık** — Tüm sitelerdeki paylaşımı genel olarak duraklatan/açan bağımsız anahtar; site bazlı tercihlerinizi korur.
- **Site aç/kapat kısayolu** — **Kısayol ata** kutusuna tıklayıp bir kombinasyon (`Ctrl`, `Alt`, `Meta` veya `F1`–`F24`) belirleyin. Bu kısayol yalnızca o an açık olan siteyi açıp kapatır. Desteklenmeyen sayfalarda ayarları değiştirmeden uyarı bildirimi gösterir; genel paylaşım kapalıyken basılırsa site durumunu günceller ve bildirimde `(Genel kapalı)` uyarısı gösterir.
- **Dil** — **Otomatik**, **Türkçe** veya **English** seçin (popup, grup başlıkları, araç çubuğu ipuçları ve toast bildirimleri anında çevrilir).
- **Kayıtlı siteler** — Yapılandırması olan tüm siteleri görüntüleyin, tek tek açıp kapatın veya silin.

---

## Tercihler (`about:config`)

| Tercih | Tür | Varsayılan | Açıklama |
| --- | --- | --- | --- |
| `userChrome.reservedKeys.webCapture.sites` | String (JSON) | `"{}"` | `{ [siteKey]: { enabled, shortcuts } }` biçiminde site bazlı kayıtlar. |
| `userChrome.reservedKeys.webCapture.enabled` | Boolean | `true` | Kısayol paylaşımının tüm sitelerde etkin olup olmadığını belirleyen genel anahtar. |
| `userChrome.reservedKeys.webCapture.toggleShortcut` | String | `""` | Aktif siteyi açıp kapatmak için atanan kısayol (ör. `"Ctrl+Alt+K"`). |
| `userChrome.reservedKeys.webCapture.locale` | String | `"auto"` | Arayüz dil tercihi (`"auto"`, `"en"` veya `"tr"`). |

---

## Proje Yapısı

| Dosya | Görevi |
| --- | --- |
| [`theme.json`](theme.json) | Sine mod bildirimi, giriş betikleri ve stil tanımları. |
| [`install-local.sh`](install-local.sh) | Atomik yerel Sine kurulum ve `mods.json` senkronizasyon betiği. |
| [`chrome/shortcut-handoff.uc.js`](chrome/shortcut-handoff.uc.js) | Tarayıcı chrome betiği: araç çubuğu ikonu, popup paneli, sekme/konum dinleyicileri, `reserved="false"` yaması ve toast bildirimleri. |
| [`chrome/shortcut-handoff-shared.js`](chrome/shortcut-handoff-shared.js) | Paylaşılan saf yardımcılar: protokol sabitleri, tuş biçimlendirme/doğrulama, kısayol sınıflandırma, hiyerarşi gruplama ve site haritası normalleştirme. |
| [`chrome/shortcut-handoff-i18n.js`](chrome/shortcut-handoff-i18n.js) | EN/TR çeviri sözlükleri, sistem dili algılama ve metin şablonu yardımcıları. |
| [`chrome/shortcut-handoff.html`](chrome/shortcut-handoff.html) | Popup iframe içinde yüklenen bağımsız HTML belgesi. |
| [`chrome/shortcut-handoff-popup.js`](chrome/shortcut-handoff-popup.js) | Popup durum yönetimi, liste/ayarlar arayüzü, tuş dinleme ve host iletişim köprüsü. |
| [`chrome/shortcut-handoff-popup.css`](chrome/shortcut-handoff-popup.css) | Açık/koyu tema destekli popup bileşen stilleri. |
| [`chrome/shortcut-handoff.css`](chrome/shortcut-handoff.css) | Araç çubuğu ikonu, panel çerçevesi ve toast bildirimi stilleri. |
| [`dev/preview.html`](dev/preview.html) | Zen'i başlatmadan çoklu site durumu ve `localStorage` kalıcılığı ile arayüzü test eden önizleme sayfası. |
| [`dev/demo-shortcuts.js`](dev/demo-shortcuts.js) | `dev/preview.html` için örnek Zen/Firefox kısayol veri kümesi. |
| [`dev/shortcut-capture-test.html`](dev/shortcut-capture-test.html) | `Ctrl+W`, `Ctrl+T`, `Ctrl+N`, `Ctrl+P` ve `Ctrl+Shift+P` tuşlarının sayfaya ulaşıp ulaşmadığını test eden örnek sayfa. |

---

## Geliştirme ve Önizleme

- Zen'i yeniden başlatmadan popup arayüzünü, site geçişlerini, tuş yakalamayı, Ayarlar ekranını ve TR/EN dil değişimini test etmek için [`dev/preview.html`](dev/preview.html) dosyasını doğrudan bir tarayıcıda açabilirsiniz.
- Seçili kısayolların sayfa düzeyindeki `keydown` dinleyicilerine `defaultPrevented` ile ulaşıp ulaşmadığını doğrulamak için [`dev/shortcut-capture-test.html`](dev/shortcut-capture-test.html) sayfasını Zen Browser içinde açabilirsiniz.
- Tüm JavaScript dosyalarının sözdizimini kontrol etmek için (Node 14+ gerekir):

```bash
node --check chrome/shortcut-handoff-shared.js chrome/shortcut-handoff-i18n.js chrome/shortcut-handoff.uc.js chrome/shortcut-handoff-popup.js
```

---

## Sınırlamalar ve Notlar

- Tarayıcının iç sayfaları (`about:*`, `chrome:*` vb.) site bazlı yapılandırılamaz ve desteklenmiyor olarak işaretlenir.
- Kısayollar aktif penceredeki XUL `<keyset>` öğelerinden keşfedilir ve `reserved="false"` niteliği ile sayfaya yönlendirilir. İlerideki Zen Browser veya Firefox güncellemeleri iç tuş kimliklerini ya da olay akışını değiştirebilir.
- **MIT Lisansı** altında sunulmaktadır.
