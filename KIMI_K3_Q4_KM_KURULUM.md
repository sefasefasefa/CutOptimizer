# Kimi K3 GGUF Q4_K_M Kurulum ve Çalıştırma Talimatları

## Gereksinimler
- ~15 GB boş disk alanı (model + araçlar)
- 16 GB RAM (yeterli)
- Windows / macOS / Linux

---

## 1. LM Studio ile (En Kolay - Önerilen)

### Adım 1: LM Studio'yu İndir ve Kur
- https://lmstudio.ai/ adresine git
- İşletim sistemine uygun sürümü indir
- Kur ve aç

### Adım 2: Modeli İndir
LM Studio'da iki yöntem var:

**A) Arama ile:**
- LM Studio'yu aç → sol üst "Search" butonuna tıkla
- "unsloth/Kimi-K3-GGUF" yaz
- Çıkan listeden `Kimi-K3-Q4_K_M.gguf` dosyasını seç → "Download" de

**B) Elle indir (daha hızlı):**
- Terminal/CMD'yi aç
- Şu komutu çalıştır:
```bash
# Önce huggingface-cli'yi kur
pip install huggingface-hub

# Sadece Q4_K_M dosyasını indir (~12 GB)
huggingface-cli download unsloth/Kimi-K3-GGUF \
  --local-dir ./kimi-k3 \
  --include "*Q4_K_M*"
```
İndirdikten sonra LM Studio'da "Local Models" → "Add Model" ile dosyayı göster.

### Adım 3: Modeli Yükle ve Çalıştır
- LM Studio'da modeli seç
- "Load Model" butonuna bas
- 16 GB RAM için GPU Offload ayarını **0** yap (CPU'da çalıştır)
- Eğer NVIDIA GPU'n varsa GPU Offload'u 10-20 arası dene
- Sağ panelde sohbete başla!

---

## 2. Ollama ile (Komut Satırı)

```bash
# Ollama'yı kur
curl -fsSL https://ollama.com/install.sh | sh
# veya Windows için ollama.com'dan indir

# GGUF dosyasını Ollama'ya import et
ollama create kimi-k3 -f Modelfile
```

`Modelfile` adlı dosya oluştur:
```
FROM ./kimi-k3/Kimi-K3-Q4_K_M.gguf
```

Sonra çalıştır:
```bash
ollama run kimi-k3
```

---

## 3. llama.cpp ile (En Esnek)

### Derleme
```bash
# macOS/Linux
git clone https://github.com/ggerganov/llama.cpp
cd llama.cpp
cmake -B build
cmake --build build --config Release -j

# Windows: https://github.com/ggerganov/llama.cpp/releases
```

### Çalıştırma
```bash
./build/bin/main \
  -m ./kimi-k3/Kimi-K3-Q4_K_M.gguf \
  -p "Merhaba, bugün nasılsın?" \
  -n 512 \
  -t 4 \
  --mlock
```

Açıklamalar:
- `-m` : model dosyasının yolu
- `-p` : prompt (soru)
- `-n` : üretilecek token sayısı
- `-t` : kaç CPU çekirdeği kullanılacak
- `--mlock` : modeli RAM'de tut (disk swap'i önler)

### Web Arayüzü ile
```bash
# llama.cpp'nin built-in server'ı
./build/bin/server \
  -m ./kimi-k3/Kimi-K3-Q4_K_M.gguf \
  --port 8080

# Tarayıcıdan http://localhost:8080 aç
```

---

## Önemli Notlar

- **16 GB RAM yetiyor** — Q4_K_M ~12 GB, kalan 4 GB sistem için yeterli
- İlk yükleme ~30-60 saniye sürebilir
- NVIDIA GPU'n varsa `-ngl 20` parametresini ekle (20 katmanı GPU'ya ata)
- CPU'da çalıştırıyorsan soru başına ~5-15 saniye arası cevap süresi normal
- Model dosyası ~12 GB, indirmesi internet hızına bağlı olarak 15-60 dk sürebilir

Hangi yöntemi denemek istersin?
